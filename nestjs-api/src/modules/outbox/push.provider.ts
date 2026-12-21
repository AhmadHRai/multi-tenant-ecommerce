import { Injectable, Logger } from '@nestjs/common';
import { DevicePlatform } from '@prisma/client';

export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');

export interface PushTargetDevice {
  token: string;
  platform: DevicePlatform;
}

export interface PushMessagePayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushDeliveryResult {
  sent: number;
  invalidTokens: string[];
}

/** Abstraction for delivering push notifications to registered mobile/web devices. */
export interface PushProvider {
  sendToDevices(
    devices: PushTargetDevice[],
    message: PushMessagePayload,
  ): Promise<PushDeliveryResult>;
}

/** Development/test push provider that logs deliveries instead of calling APNs/FCM. */
@Injectable()
export class MockPushProvider implements PushProvider {
  private readonly logger = new Logger(MockPushProvider.name);

  sendToDevices(
    devices: PushTargetDevice[],
    message: PushMessagePayload,
  ): Promise<PushDeliveryResult> {
    if (devices.length === 0) {
      return Promise.resolve({ sent: 0, invalidTokens: [] });
    }
    this.logger.debug(
      `[MockPushProvider] Dispatched "${message.title}" to ${devices.length} device(s)`,
    );
    return Promise.resolve({
      sent: devices.length,
      invalidTokens: [],
    });
  }
}
