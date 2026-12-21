import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IdempotencyStatus, Prisma } from '@prisma/client';
import { lastValueFrom, of, throwError } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { IdempotencyService } from './idempotency.service';

interface MockResponse {
  statusCode: number;
  status: jest.Mock;
}

function makeContext(params: {
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, unknown>;
  userId?: string;
  method?: string;
  baseUrl?: string;
  path?: string;
}): { context: ExecutionContext; response: MockResponse } {
  const response: MockResponse = {
    statusCode: 201,
    status: jest.fn(function (this: MockResponse, code: number) {
      this.statusCode = code;
      return this;
    }),
  };

  const request = {
    headers: params.headers ?? {},
    body: params.body ?? { amount: 100 },
    query: params.query ?? {},
    user: params.userId ? { id: params.userId } : undefined,
    ip: '127.0.0.1',
    method: params.method ?? 'POST',
    baseUrl: params.baseUrl ?? '/api',
    path: params.path ?? '/checkout',
  };

  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
    getHandler: () => () => undefined,
    getClass: () => class DummyController {},
  } as unknown as ExecutionContext;

  return { context, response };
}

function makeUniqueError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.8.0',
    meta: { target: ['key', 'actorId', 'route'] },
  });
}

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;
  let idempotencyService: IdempotencyService;
  let reflectorMock: { getAllAndOverride: jest.Mock };
  let prismaMock: {
    idempotencyKey: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(() => {
    reflectorMock = { getAllAndOverride: jest.fn().mockReturnValue({}) };
    prismaMock = {
      idempotencyKey: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(),
      },
    };

    idempotencyService = new IdempotencyService(
      prismaMock as unknown as PrismaService,
    );
    interceptor = new IdempotencyInterceptor(
      reflectorMock as unknown as Reflector,
      idempotencyService,
    );
  });

  it('passes through when idempotency key is optional and omitted', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue({ required: false });
    const { context } = makeContext({ userId: 'u-1' });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    const result = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual({ ok: true });
    expect(prismaMock.idempotencyKey.create).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when idempotency key is required and missing', () => {
    reflectorMock.getAllAndOverride.mockReturnValue({ required: true });
    const { context } = makeContext({ userId: 'u-1' });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    expect(() => interceptor.intercept(context, next)).toThrow(
      new BadRequestException('Idempotency-Key header is required'),
    );
  });

  it('executes handler and persists completed response for a fresh idempotency key', async () => {
    prismaMock.idempotencyKey.create.mockResolvedValue({ id: 'idem-1' });
    const { context } = makeContext({
      userId: 'u-1',
      headers: { 'idempotency-key': 'key-fresh' },
      body: { addressId: 'addr-1' },
    });
    const next: CallHandler = { handle: () => of({ orderId: 'ord-1' }) };

    const result = await lastValueFrom(interceptor.intercept(context, next));

    expect(result).toEqual({ orderId: 'ord-1' });
    expect(prismaMock.idempotencyKey.update).toHaveBeenCalledWith({
      where: { id: 'idem-1' },
      data: {
        status: IdempotencyStatus.completed,
        responseStatus: 201,
        responseBody: { orderId: 'ord-1' },
      },
    });
  });

  it('replays cached response without re-invoking handler when key is completed', async () => {
    const body = { addressId: 'addr-1' };
    const hash = idempotencyService.computeRequestHash(body);
    prismaMock.idempotencyKey.create.mockRejectedValue(makeUniqueError());
    prismaMock.idempotencyKey.findUnique.mockResolvedValue({
      id: 'idem-1',
      requestHash: hash,
      status: IdempotencyStatus.completed,
      responseStatus: 201,
      responseBody: { orderId: 'ord-cached' },
      expiresAt: new Date(Date.now() + 60_000),
      updatedAt: new Date(),
    });

    const { context, response } = makeContext({
      userId: 'u-1',
      headers: { 'idempotency-key': 'key-replay' },
      body,
    });
    const handleSpy = jest.fn(() => of({ orderId: 'should-not-run' }));

    const result = await lastValueFrom(
      interceptor.intercept(context, { handle: handleSpy }),
    );

    expect(result).toEqual({ orderId: 'ord-cached' });
    expect(response.status).toHaveBeenCalledWith(201);
    expect(handleSpy).not.toHaveBeenCalled();
  });

  it('throws ConflictException (409) when a matching request is currently in-flight', async () => {
    const body = { addressId: 'addr-1' };
    const hash = idempotencyService.computeRequestHash(body);
    prismaMock.idempotencyKey.create.mockRejectedValue(makeUniqueError());
    prismaMock.idempotencyKey.findUnique.mockResolvedValue({
      id: 'idem-1',
      requestHash: hash,
      status: IdempotencyStatus.processing,
      responseStatus: null,
      responseBody: null,
      expiresAt: new Date(Date.now() + 60_000),
      updatedAt: new Date(),
    });

    const { context } = makeContext({
      userId: 'u-1',
      headers: { 'idempotency-key': 'key-inflight' },
      body,
    });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await expect(
      lastValueFrom(interceptor.intercept(context, next)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws UnprocessableEntityException (422) when key is reused with a different payload', async () => {
    const originalHash = idempotencyService.computeRequestHash({
      addressId: 'addr-1',
    });
    prismaMock.idempotencyKey.create.mockRejectedValue(makeUniqueError());
    prismaMock.idempotencyKey.findUnique.mockResolvedValue({
      id: 'idem-1',
      requestHash: originalHash,
      status: IdempotencyStatus.completed,
      responseStatus: 201,
      responseBody: { ok: true },
      expiresAt: new Date(Date.now() + 60_000),
      updatedAt: new Date(),
    });

    const { context } = makeContext({
      userId: 'u-1',
      headers: { 'idempotency-key': 'key-mismatch' },
      body: { addressId: 'addr-different' },
    });
    const next: CallHandler = { handle: () => of({ ok: true }) };

    await expect(
      lastValueFrom(interceptor.intercept(context, next)),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('marks idempotency record as failed when downstream handler throws', async () => {
    prismaMock.idempotencyKey.create.mockResolvedValue({ id: 'idem-fail' });
    const { context } = makeContext({
      userId: 'u-1',
      headers: { 'idempotency-key': 'key-error' },
    });
    const next: CallHandler = {
      handle: () => throwError(() => new BadRequestException('Boom')),
    };

    await expect(
      lastValueFrom(interceptor.intercept(context, next)),
    ).rejects.toThrow('Boom');
    expect(prismaMock.idempotencyKey.update).toHaveBeenCalledWith({
      where: { id: 'idem-fail' },
      data: { status: IdempotencyStatus.failed },
    });
  });
});
