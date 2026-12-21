import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from './mail.service';

describe('MailService', () => {
  let service: MailService;

  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    JWT_SECRET: process.env.JWT_SECRET,
    MAIL_PROVIDER: process.env.MAIL_PROVIDER,
    MAIL_FROM: process.env.MAIL_FROM,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    MAIL_SEND_IN_TEST: process.env.MAIL_SEND_IN_TEST,
  };
  const originalFetch = global.fetch;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'test-secret-for-aes-256-gcm-roundtrip-32chars';

    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService],
    }).compile();

    service = module.get<MailService>(MailService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    jest.restoreAllMocks();
  });

  describe('AES-256-GCM token encryption', () => {
    it('round-trips raw tokens through encryptSecretToken and decryptSecretToken', () => {
      const rawToken = 'reset_tok_9876543210_abcdef';
      const encrypted = service.encryptSecretToken(rawToken);

      expect(encrypted).not.toContain(rawToken);
      expect(encrypted.split('.')).toHaveLength(3);
      expect(service.decryptSecretToken(encrypted)).toBe(rawToken);
    });

    it('rejects tampered ciphertext, auth tag, or malformed tokens by returning null', () => {
      const encrypted = service.encryptSecretToken('sensitive-reset-token');
      const [iv, tag, cipher] = encrypted.split('.');
      expect(iv).toBeDefined();
      expect(tag).toBeDefined();
      expect(cipher).toBeDefined();

      const flippedCipher =
        (cipher!.startsWith('A') ? 'B' : 'A') + cipher!.slice(1);
      const flippedTag = (tag!.startsWith('A') ? 'B' : 'A') + tag!.slice(1);

      expect(service.decryptSecretToken(`${iv}.${tag}.${flippedCipher}`)).toBe(
        null,
      );
      expect(service.decryptSecretToken(`${iv}.${flippedTag}.${cipher}`)).toBe(
        null,
      );
      expect(service.decryptSecretToken('not-a-valid-token')).toBe(null);
    });
  });

  describe('provider dispatch', () => {
    it('dispatches via console provider without invoking fetch when MAIL_PROVIDER=console', async () => {
      process.env.NODE_ENV = 'test';
      process.env.MAIL_SEND_IN_TEST = 'true';
      process.env.MAIL_PROVIDER = 'console';

      const fetchMock = jest.fn();
      global.fetch = fetchMock;
      const logSpy = jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);

      await service.send({
        to: 'user@example.com',
        subject: 'Hello',
        text: 'Welcome aboard',
      });

      expect(fetchMock).not.toHaveBeenCalled();
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('[ConsoleMailProvider] To: user@example.com'),
      );
    });

    it('dispatches via Resend HTTP API when MAIL_PROVIDER=resend', async () => {
      process.env.NODE_ENV = 'test';
      process.env.MAIL_SEND_IN_TEST = 'true';
      process.env.MAIL_PROVIDER = 'resend';
      process.env.MAIL_FROM = 'MTEcom <no-reply@mtecom.test>';
      process.env.RESEND_API_KEY = 're_test_key_123';

      const fetchMock = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: jest.fn().mockResolvedValue('{"id":"email_1"}'),
      });
      global.fetch = fetchMock;

      await service.send({
        to: 'buyer@example.com',
        subject: 'Password Reset',
        text: 'Reset link here',
        html: '<p>Reset link here</p>',
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [
        string,
        { method: string; headers: Record<string, string>; body: string },
      ];
      expect(url).toBe('https://api.resend.com/emails');
      expect(init.method).toBe('POST');
      expect(init.headers.Authorization).toBe('Bearer re_test_key_123');
      expect(JSON.parse(init.body)).toEqual({
        from: 'MTEcom <no-reply@mtecom.test>',
        to: ['buyer@example.com'],
        subject: 'Password Reset',
        text: 'Reset link here',
        html: '<p>Reset link here</p>',
      });
    });

    it('throws when MAIL_PROVIDER=resend returns a non-OK HTTP response', async () => {
      process.env.NODE_ENV = 'test';
      process.env.MAIL_SEND_IN_TEST = 'true';
      process.env.MAIL_PROVIDER = 'resend';
      process.env.RESEND_API_KEY = 're_test_key_123';

      const fetchMock = jest.fn().mockResolvedValue({
        ok: false,
        status: 422,
        text: jest.fn().mockResolvedValue('invalid sender'),
      });
      global.fetch = fetchMock;

      await expect(
        service.send({
          to: 'buyer@example.com',
          subject: 'Test',
          text: 'Body',
        }),
      ).rejects.toThrow('Resend API error (422): invalid sender');
    });
  });
});
