import {
  ConflictException,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IdempotencyStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sha256Hex } from '../utils/token-crypto';

const TTL_MS = 24 * 60 * 60 * 1000;
const STALE_PROCESSING_MS = 2 * 60 * 1000;

export type IdempotencyBeginResult =
  | {
      replay: true;
      statusCode: number;
      body: Prisma.JsonValue | null;
    }
  | {
      replay: false;
      recordId: string;
    };

function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(value).sort()) {
    sorted[key] = canonicalize(record[key]);
  }
  return sorted;
}

@Injectable()
export class IdempotencyService {
  private readonly logger = new Logger(IdempotencyService.name);

  constructor(private readonly prisma: PrismaService) {}

  computeRequestHash(body: unknown): string {
    const normalized = JSON.stringify(canonicalize(body ?? {}));
    return sha256Hex(normalized);
  }

  async begin(params: {
    key: string;
    actorId: string;
    route: string;
    requestHash: string;
  }): Promise<IdempotencyBeginResult> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TTL_MS);

    try {
      const created = await this.prisma.idempotencyKey.create({
        data: {
          key: params.key,
          actorId: params.actorId,
          route: params.route,
          requestHash: params.requestHash,
          status: IdempotencyStatus.processing,
          expiresAt,
        },
      });
      return { replay: false, recordId: created.id };
    } catch (err) {
      if (
        !(err instanceof Prisma.PrismaClientKnownRequestError) ||
        err.code !== 'P2002'
      ) {
        throw err;
      }
    }

    const existing = await this.prisma.idempotencyKey.findUnique({
      where: {
        key_actorId_route: {
          key: params.key,
          actorId: params.actorId,
          route: params.route,
        },
      },
    });

    if (!existing) {
      const created = await this.prisma.idempotencyKey.create({
        data: {
          key: params.key,
          actorId: params.actorId,
          route: params.route,
          requestHash: params.requestHash,
          status: IdempotencyStatus.processing,
          expiresAt,
        },
      });
      return { replay: false, recordId: created.id };
    }

    if (existing.expiresAt < now) {
      // Atomic conditional claim so concurrent expired-key requests cannot both execute
      const refreshed = await this.prisma.idempotencyKey.updateMany({
        where: {
          id: existing.id,
          expiresAt: { lt: now },
        },
        data: {
          requestHash: params.requestHash,
          status: IdempotencyStatus.processing,
          responseStatus: null,
          responseBody: Prisma.JsonNull,
          expiresAt,
        },
      });
      if (refreshed.count === 0) {
        throw new ConflictException(
          'A request with this idempotency key is currently in progress',
        );
      }
      return { replay: false, recordId: existing.id };
    }

    if (existing.requestHash !== params.requestHash) {
      throw new UnprocessableEntityException(
        'Idempotency key reused with a different request payload',
      );
    }

    if (existing.status === IdempotencyStatus.processing) {
      const staleBefore = new Date(now.getTime() - STALE_PROCESSING_MS);
      if (existing.updatedAt < staleBefore) {
        const reclaimed = await this.prisma.idempotencyKey.updateMany({
          where: {
            id: existing.id,
            status: IdempotencyStatus.processing,
            updatedAt: { lt: staleBefore },
          },
          data: {
            status: IdempotencyStatus.processing,
            responseStatus: null,
            responseBody: Prisma.JsonNull,
            expiresAt,
          },
        });
        if (reclaimed.count > 0) {
          this.logger.warn(
            `Reclaimed stale processing idempotency key ${existing.id}`,
          );
          return { replay: false, recordId: existing.id };
        }
      }
      throw new ConflictException(
        'A request with this idempotency key is currently in progress',
      );
    }

    if (existing.status === IdempotencyStatus.completed) {
      return {
        replay: true,
        statusCode: existing.responseStatus ?? 200,
        body: existing.responseBody,
      };
    }

    const retried = await this.prisma.idempotencyKey.updateMany({
      where: {
        id: existing.id,
        status: IdempotencyStatus.failed,
      },
      data: {
        status: IdempotencyStatus.processing,
        responseStatus: null,
        responseBody: Prisma.JsonNull,
        expiresAt,
      },
    });

    if (retried.count === 0) {
      throw new ConflictException(
        'A request with this idempotency key is currently in progress',
      );
    }

    return { replay: false, recordId: existing.id };
  }

  async complete(
    recordId: string,
    statusCode: number,
    body: unknown,
  ): Promise<void> {
    const serialized =
      body === undefined
        ? Prisma.JsonNull
        : (JSON.parse(JSON.stringify(body)) as Prisma.InputJsonValue);

    await this.prisma.idempotencyKey.update({
      where: { id: recordId },
      data: {
        status: IdempotencyStatus.completed,
        responseStatus: statusCode,
        responseBody: serialized,
      },
    });
  }

  async fail(recordId: string): Promise<void> {
    await this.prisma.idempotencyKey
      .update({
        where: { id: recordId },
        data: { status: IdempotencyStatus.failed },
      })
      .catch((err: unknown) => {
        this.logger.error(
          `Failed to mark idempotency key ${recordId} as failed`,
          err instanceof Error ? err.stack : String(err),
        );
      });
  }

  async pruneExpired(now: Date = new Date()): Promise<number> {
    const result = await this.prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return result.count;
  }
}
