import { createHash, randomBytes } from 'crypto';

/** Computes a lowercase hexadecimal SHA-256 digest of the input string. */
export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Hashes an opaque bearer/refresh/reset token using SHA-256 for safe database storage. */
export function hashOpaqueToken(rawToken: string): string {
  return sha256Hex(rawToken);
}

/** Generates a cryptographically secure 256-bit URL-safe opaque token. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}
