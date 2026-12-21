import { Injectable, Logger } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { getAuthEnv, getMailEnv } from '../../common/config/env.schema';
import { renderPasswordResetEmail } from './templates/password-reset.template';

export interface SendMailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface MailProvider {
  readonly name: string;
  send(input: SendMailInput): Promise<void>;
}

/**
 * Transactional email service:
 * - `resend` (Resend HTTP API) — the only real delivery provider
 * - `console` (local dev fallback; logs instead of sending)
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private deriveEncryptionKey(): Buffer {
    const secret = getAuthEnv().jwtSecret ?? 'mtecom-dev-fallback-key';
    return createHash('sha256')
      .update(`mtecom:mail-reset-token:${secret}`)
      .digest();
  }

  encryptSecretToken(rawToken: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(
      'aes-256-gcm',
      this.deriveEncryptionKey(),
      iv,
    );
    const encrypted = Buffer.concat([
      cipher.update(rawToken, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
  }

  decryptSecretToken(encoded: string): string | null {
    const parts = encoded.split('.');
    const [ivPart, tagPart, encryptedPart] = parts;
    if (
      parts.length !== 3 ||
      ivPart === undefined ||
      tagPart === undefined ||
      encryptedPart === undefined
    ) {
      return null;
    }
    try {
      const iv = Buffer.from(ivPart, 'base64url');
      const tag = Buffer.from(tagPart, 'base64url');
      const encrypted = Buffer.from(encryptedPart, 'base64url');
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.deriveEncryptionKey(),
        iv,
      );
      decipher.setAuthTag(tag);
      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]);
      return decrypted.toString('utf8');
    } catch {
      return null;
    }
  }

  async send(input: SendMailInput): Promise<void> {
    const cfg = getMailEnv();

    if (
      process.env.NODE_ENV === 'test' &&
      process.env.MAIL_SEND_IN_TEST !== 'true'
    ) {
      this.logger.debug(
        `[TestMailGuard] Suppressed outbound email "${input.subject}" to ${input.to}`,
      );
      return;
    }

    if (cfg.provider === 'resend') {
      if (!cfg.resendApiKey) {
        throw new Error(
          'RESEND_API_KEY is not configured while MAIL_PROVIDER=resend',
        );
      }
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [input.to],
          subject: input.subject,
          text: input.text,
          html: input.html ?? `<p>${input.text}</p>`,
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Resend API error (${res.status}): ${body}`);
      }
      return;
    }

    // Default console provider (never logs raw tokens in production)
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(
        `[ConsoleMailProvider] MAIL_PROVIDER=console in production. Email "${input.subject}" to ${input.to} was not delivered externally. Configure MAIL_PROVIDER=resend (see project-details/OPERATIONS.md).`,
      );
    } else {
      this.logger.log(
        `[ConsoleMailProvider] To: ${input.to} | Subject: ${input.subject} | Body: ${input.text}`,
      );
    }
  }

  async sendPasswordResetEmail(params: {
    to: string;
    rawToken: string;
    expiresAt: string;
  }): Promise<void> {
    const cfg = getMailEnv();
    const baseUrl = cfg.appWebUrl.replace(/\/+$/, '');
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(params.rawToken)}`;
    const rendered = renderPasswordResetEmail({
      resetUrl,
      expiresAt: params.expiresAt,
      recipientEmail: params.to,
    });
    await this.send({
      to: params.to,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });
  }
}
