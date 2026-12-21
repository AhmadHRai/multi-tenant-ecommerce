import { applyDecorators, SetMetadata, UseInterceptors } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { IdempotencyInterceptor } from './idempotency.interceptor';

export const IDEMPOTENCY_OPTIONS_KEY = 'idempotency_options';

export interface IdempotentOptions {
  required?: boolean;
}

export function Idempotent(options: IdempotentOptions = {}) {
  return applyDecorators(
    SetMetadata(IDEMPOTENCY_OPTIONS_KEY, options),
    UseInterceptors(IdempotencyInterceptor),
    ApiHeader({
      name: 'Idempotency-Key',
      required: Boolean(options.required),
      description: 'Client-generated idempotency key for safe retries',
    }),
  );
}
