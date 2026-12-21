import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Response } from 'express';
import { Observable, from, of } from 'rxjs';
import { catchError, mergeMap } from 'rxjs/operators';
import { RequestWithUser } from '../decorators/current-user.decorator';
import {
  IDEMPOTENCY_OPTIONS_KEY,
  IdempotentOptions,
} from './idempotency.decorator';
import { IdempotencyService } from './idempotency.service';

const MAX_KEY_LENGTH = 255;

function normalizeRoute(method: string, baseUrl: string, path: string): string {
  const combined = `${baseUrl}${path}`.replace(/\/+$/, '') || '/';
  return `${method.toUpperCase()} ${combined}`;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly idempotencyService: IdempotencyService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options =
      this.reflector.getAllAndOverride<IdempotentOptions>(
        IDEMPOTENCY_OPTIONS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? {};

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithUser>();
    const response = http.getResponse<Response>();

    const rawKey = request.headers['idempotency-key'];
    const key = Array.isArray(rawKey)
      ? rawKey[0]?.trim()
      : typeof rawKey === 'string'
        ? rawKey.trim()
        : undefined;

    if (!key) {
      if (options.required) {
        throw new BadRequestException('Idempotency-Key header is required');
      }
      return next.handle();
    }

    if (key.length > MAX_KEY_LENGTH) {
      throw new BadRequestException(
        `Idempotency-Key must not exceed ${MAX_KEY_LENGTH} characters`,
      );
    }

    const guestHeader = request.headers['x-guest-id'];
    const guestId = Array.isArray(guestHeader)
      ? guestHeader[0]?.trim()
      : typeof guestHeader === 'string'
        ? guestHeader.trim()
        : undefined;
    const actorId =
      request.user?.id ??
      (guestId ? `guest:${guestId}` : `ip:${request.ip ?? 'unknown'}`);
    const route = normalizeRoute(request.method, request.baseUrl, request.path);
    const vendorHeader = request.headers['x-vendor-id'];
    const scopedVendorId = Array.isArray(vendorHeader)
      ? vendorHeader[0]?.trim()
      : typeof vendorHeader === 'string'
        ? vendorHeader.trim()
        : undefined;
    const queryObj =
      (request.query as Record<string, unknown> | undefined) ?? {};
    const hasExtraScope =
      Object.keys(queryObj).length > 0 || Boolean(scopedVendorId);
    const requestHash = this.idempotencyService.computeRequestHash(
      hasExtraScope
        ? {
            body: (request.body as unknown) ?? {},
            query: queryObj,
            vendorId: scopedVendorId ?? null,
          }
        : ((request.body as unknown) ?? {}),
    );

    return from(
      this.idempotencyService.begin({
        key,
        actorId,
        route,
        requestHash,
      }),
    ).pipe(
      mergeMap((result) => {
        if (result.replay) {
          response.status(result.statusCode);
          return of(result.body);
        }

        // Only mark failed if the handler itself fails; never flip a committed mutation to failed if complete() errors
        return next.handle().pipe(
          catchError((err: unknown) =>
            from(this.idempotencyService.fail(result.recordId)).pipe(
              mergeMap(() => {
                throw err;
              }),
            ),
          ),
          mergeMap((data) =>
            from(
              this.idempotencyService
                .complete(result.recordId, response.statusCode, data)
                .catch((completeErr: unknown) => {
                  this.logger.error(
                    `Failed to persist completed idempotency record ${result.recordId}`,
                    completeErr instanceof Error
                      ? completeErr.stack
                      : String(completeErr),
                  );
                }),
            ).pipe(mergeMap(() => of(data))),
          ),
        );
      }),
    );
  }
}
