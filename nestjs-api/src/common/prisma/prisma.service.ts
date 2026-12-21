import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  createTenantScopedClient,
  TenantPrismaClient,
  TenantTransactionClient,
} from './tenant-prisma';

export type PrismaTransactionClient = Prisma.TransactionClient;
export type {
  PrismaDbClient,
  TenantPrismaClient,
  TenantTransactionClient,
} from './tenant-prisma';

function isRetryablePrismaError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2034') return true;
    if (err.code === 'P2010') {
      const pgCode =
        typeof err.meta?.code === 'string' ? err.meta.code : undefined;
      if (pgCode === '40001' || pgCode === '40P01') return true;
    }
  }
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (code === '40001' || code === '40P01') return true;
  }
  return false;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not configured');
    }
    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }

  /**
   * Returns a fail-closed Prisma client scoped to `vendorId` across all
   * strict tenant-owned models (`TENANT_SCOPED_MODELS`).
   */
  forVendor(vendorId: string): TenantPrismaClient {
    return createTenantScopedClient(this, vendorId);
  }

  /**
   * Executes an interactive transaction on a vendor-scoped Prisma client so
   * every tenant-owned query/mutation inside `fn` is automatically scoped.
   */
  vendorTransaction<T>(
    vendorId: string,
    fn: (tx: TenantTransactionClient) => Promise<T>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: Prisma.TransactionIsolationLevel;
    },
  ): Promise<T> {
    const scoped = this.forVendor(vendorId);
    return scoped.$transaction(fn, options);
  }

  async withRetry<T>(operation: () => Promise<T>, maxAttempts = 3): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (err) {
        lastError = err;
        if (!isRetryablePrismaError(err) || attempt === maxAttempts) {
          throw err;
        }
        const backoffMs = 25 * attempt + Math.floor(Math.random() * 50);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
      }
    }
    throw lastError;
  }
}
