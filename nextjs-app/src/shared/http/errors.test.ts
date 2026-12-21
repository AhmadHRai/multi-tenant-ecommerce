import { describe, expect, it } from 'vitest';

import {
  ApiError,
  extractErrorMessage,
  normalizeApiError,
} from '@/shared/http/errors';

describe('shared/http/errors', () => {
  describe('ApiError', () => {
    it('constructs an Error subclass with status, code, and details', () => {
      const details = { field: 'email' };
      const err = new ApiError('Conflict', 409, {
        code: 'EMAIL_TAKEN',
        details,
      });

      expect(err).toBeInstanceOf(Error);
      expect(err).toBeInstanceOf(ApiError);
      expect(err.name).toBe('ApiError');
      expect(err.message).toBe('Conflict');
      expect(err.status).toBe(409);
      expect(err.code).toBe('EMAIL_TAKEN');
      expect(err.details).toEqual(details);
    });
  });

  describe('extractErrorMessage', () => {
    it('returns non-empty string payloads directly and falls back for blank strings', () => {
      expect(extractErrorMessage('Custom message')).toBe('Custom message');
      expect(extractErrorMessage('   ', 'Fallback')).toBe('Fallback');
    });

    it('parses NestJS string message payloads', () => {
      expect(
        extractErrorMessage({
          statusCode: 400,
          message: 'Email already exists',
          error: 'Bad Request',
        })
      ).toBe('Email already exists');
    });

    it('joins NestJS class-validator string[] message payloads and ignores non-string entries', () => {
      expect(
        extractErrorMessage({
          statusCode: 400,
          message: ['email must be an email', 'password is too short'],
          error: 'Bad Request',
        })
      ).toBe('email must be an email. password is too short');

      expect(
        extractErrorMessage({
          message: ['only valid string', 42, null],
        })
      ).toBe('only valid string');
    });

    it('falls back to payload.error when message is missing or empty array', () => {
      expect(
        extractErrorMessage({
          statusCode: 403,
          message: [],
          error: 'Forbidden',
        })
      ).toBe('Forbidden');

      expect(extractErrorMessage({ error: 'Unauthorized' })).toBe(
        'Unauthorized'
      );
    });

    it('returns fallback for null, undefined, primitives, or empty objects', () => {
      expect(extractErrorMessage(null)).toBe('An unexpected error occurred');
      expect(extractErrorMessage(undefined, 'Custom fallback')).toBe(
        'Custom fallback'
      );
      expect(extractErrorMessage(500, 'Network timeout')).toBe(
        'Network timeout'
      );
      expect(extractErrorMessage({}, 'Empty')).toBe('Empty');
    });
  });

  describe('normalizeApiError', () => {
    it.each([
      [400, 'Invalid request. Please check your input.'],
      [401, 'Please sign in to continue.'],
      [403, 'You do not have permission to perform this action.'],
      [404, 'The requested resource was not found.'],
      [409, 'This action conflicts with the current state.'],
      [422, 'The submitted data could not be processed.'],
      [429, 'Too many requests. Please wait a moment and try again.'],
      [500, 'A server error occurred. Please try again shortly.'],
      [503, 'An unexpected error occurred.'],
      [0, 'An unexpected error occurred.'],
    ])(
      'maps HTTP status %i to its default user-facing message when payload has no message',
      (status, expectedMessage) => {
        const err = normalizeApiError(status, null);

        expect(err).toBeInstanceOf(ApiError);
        expect(err.status).toBe(status);
        expect(err.message).toBe(expectedMessage);
        expect(err.code).toBeUndefined();
        expect(err.details).toBeNull();
      }
    );

    it('preserves NestJS message, string code, and details on normalized ApiError', () => {
      const payload = {
        statusCode: 409,
        code: 'SLUG_ALREADY_EXISTS',
        message: ['slug must be unique', 'vendor already registered'],
      };

      const err = normalizeApiError(409, payload);

      expect(err.status).toBe(409);
      expect(err.message).toBe(
        'slug must be unique. vendor already registered'
      );
      expect(err.code).toBe('SLUG_ALREADY_EXISTS');
      expect(err.details).toEqual(payload);
    });

    it('ignores non-string code values in error payloads', () => {
      const err = normalizeApiError(500, {
        code: 12345,
        message: 'Upstream timeout',
      });

      expect(err.message).toBe('Upstream timeout');
      expect(err.code).toBeUndefined();
    });
  });
});
