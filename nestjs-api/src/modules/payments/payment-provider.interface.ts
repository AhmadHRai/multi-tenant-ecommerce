import { PaymentIntentStatus, PaymentMethod } from '@prisma/client';

export interface CreatePaymentIntentInput {
  checkoutSessionId: string;
  userId: string;
  amount: string;
  currency: string;
  method: PaymentMethod;
  expiresAt: Date | null;
}

export interface ProviderIntentResult {
  provider: string;
  status: PaymentIntentStatus;
  externalRef: string;
  clientSecret: string | null;
}

/**
 * Gateway-agnostic PaymentProvider contract.
 * Implement this interface to plug in a standalone payment microservice or SDK.
 */
export interface PaymentProvider {
  readonly name: string;
  readonly method: PaymentMethod;
  isAvailable(): boolean;
  createIntent(input: CreatePaymentIntentInput): Promise<ProviderIntentResult>;
}
