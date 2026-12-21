import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { OutboxStatus, Prisma, UserStatus } from '@prisma/client';
import { getOutboxEnv } from '../../common/config/env.schema';
import {
  PrismaService,
  PrismaTransactionClient,
} from '../../common/prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { PUSH_PROVIDER } from './push.provider';
import type { PushProvider } from './push.provider';

export interface EnqueueOutboxEventInput {
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: Prisma.InputJsonValue;
  nextRunAt?: Date;
}

interface ClaimedOutboxRow {
  id: string;
  aggregateType: string;
  aggregateId: string;
  eventType: string;
  payload: unknown;
  attempts: number;
}

const MAX_OUTBOX_ATTEMPTS = 5;

function asRecord(val: unknown): Record<string, unknown> | null {
  return typeof val === 'object' && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function getStringProp(
  record: Record<string, unknown> | null,
  key: string,
): string | undefined {
  const val = record?.[key];
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

/** Transactional outbox dispatcher that reliably polls and delivers asynchronous notifications. */
@Injectable()
export class OutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxService.name);
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(PUSH_PROVIDER) private readonly pushProvider: PushProvider,
    private readonly mailService: MailService,
  ) {}

  onModuleInit(): void {
    const outboxEnv = getOutboxEnv();
    if (!outboxEnv.workerEnabled || outboxEnv.isTest) {
      return;
    }

    this.pollTimer = setInterval(() => {
      void this.processBatch().catch((err: unknown) => {
        this.logger.error(
          'Outbox worker batch failed',
          err instanceof Error ? err.stack : String(err),
        );
      });
    }, outboxEnv.pollIntervalMs);

    if (typeof this.pollTimer.unref === 'function') {
      this.pollTimer.unref();
    }
  }

  onModuleDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async enqueue(tx: PrismaTransactionClient, input: EnqueueOutboxEventInput) {
    return tx.outboxEvent.create({
      data: {
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        eventType: input.eventType,
        payload: input.payload,
        status: OutboxStatus.pending,
        nextRunAt: input.nextRunAt ?? new Date(),
      },
    });
  }

  async processBatch(limit = 20): Promise<number> {
    if (this.isProcessing) {
      return 0;
    }
    this.isProcessing = true;
    try {
      const leaseMs = getOutboxEnv().leaseSeconds * 1000;
      const now = new Date();
      const leaseExpiresAt = new Date(now.getTime() + leaseMs);
      const claimed = await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<ClaimedOutboxRow[]>`
          SELECT id, "aggregateType", "aggregateId", "eventType", payload, attempts
          FROM "OutboxEvent"
          WHERE (
            status = 'pending'::"OutboxStatus"
            AND "nextRunAt" <= NOW()
          ) OR (
            status = 'processing'::"OutboxStatus"
            AND "leaseExpiresAt" IS NOT NULL
            AND "leaseExpiresAt" <= NOW()
          )
          ORDER BY "createdAt" ASC
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
        `;

        if (rows.length === 0) {
          return [];
        }

        const ids = rows.map((row) => row.id);
        await tx.outboxEvent.updateMany({
          where: { id: { in: ids } },
          data: {
            status: OutboxStatus.processing,
            lockedAt: now,
            leaseExpiresAt,
          },
        });

        return rows;
      });

      for (const row of claimed) {
        try {
          await this.dispatchEvent(row);
          await this.prisma.outboxEvent.update({
            where: { id: row.id },
            data: {
              status: OutboxStatus.completed,
              processedAt: new Date(),
              lockedAt: null,
              leaseExpiresAt: null,
              lastError: null,
            },
          });
        } catch (err: unknown) {
          const nextAttempts = row.attempts + 1;
          const reachedMax = nextAttempts >= MAX_OUTBOX_ATTEMPTS;
          const backoffMs = Math.min(2 ** nextAttempts * 5000, 300_000);
          await this.prisma.outboxEvent.update({
            where: { id: row.id },
            data: {
              status: reachedMax ? OutboxStatus.failed : OutboxStatus.pending,
              lockedAt: null,
              leaseExpiresAt: null,
              attempts: nextAttempts,
              nextRunAt: new Date(Date.now() + backoffMs),
              lastError: err instanceof Error ? err.message : String(err),
            },
          });
        }
      }

      return claimed.length;
    } finally {
      this.isProcessing = false;
    }
  }

  private async dispatchEvent(event: ClaimedOutboxRow): Promise<void> {
    const payload = asRecord(event.payload);

    if (event.eventType === 'auth.password_reset') {
      const userId = getStringProp(payload, 'userId') ?? event.aggregateId;
      const email = getStringProp(payload, 'email');
      const encryptedToken = getStringProp(payload, 'encryptedToken');
      const expiresAt =
        getStringProp(payload, 'expiresAt') ?? new Date().toISOString();

      if (email && encryptedToken) {
        const rawToken = this.mailService.decryptSecretToken(encryptedToken);
        if (rawToken) {
          await this.mailService.sendPasswordResetEmail({
            to: email,
            rawToken,
            expiresAt,
          });
        } else {
          this.logger.warn(
            `Unable to decrypt password reset token for outbox event ${event.id}`,
          );
        }
        // Scrub encrypted token from persisted outbox payload after dispatch
        const scrubbedPayload: Record<string, Prisma.InputJsonValue> = {
          userId,
          email,
          expiresAt,
          tokenScrubbed: true,
        };
        const tokenId = getStringProp(payload, 'tokenId');
        if (tokenId) scrubbedPayload.tokenId = tokenId;
        await this.prisma.outboxEvent.update({
          where: { id: event.id },
          data: { payload: scrubbedPayload },
        });
      }
      this.logger.log(
        `Processed auth.password_reset outbox event for user ${userId}`,
      );
      return;
    }

    const userId = getStringProp(payload, 'userId');
    if (!userId) {
      return;
    }

    const devices = await this.prisma.deviceToken.findMany({
      where: {
        userId,
        isActive: true,
        user: { status: UserStatus.active },
      },
      select: { token: true, platform: true },
    });

    if (devices.length === 0) {
      return;
    }

    const title = getStringProp(payload, 'title') ?? 'MTEcom Update';
    const body =
      getStringProp(payload, 'message') ??
      getStringProp(payload, 'body') ??
      `Order ${event.aggregateId} updated`;

    const result = await this.pushProvider.sendToDevices(devices, {
      title,
      body,
      data: {
        eventType: event.eventType,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
      },
    });

    if (result.invalidTokens.length > 0) {
      await this.prisma.deviceToken.updateMany({
        where: { token: { in: result.invalidTokens } },
        data: { isActive: false },
      });
    }
  }
}
