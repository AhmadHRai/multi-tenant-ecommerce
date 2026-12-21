import { Injectable } from '@nestjs/common';
import {
  getMobileConfigEnv,
  getPaymentEnv,
} from '../../common/config/env.schema';
import { AppConfigResponseDto } from './dto/app-config.dto';

/** Parses a `major.minor.patch` semantic version string into a numeric tuple, or `null` if invalid. */
export function parseSemver(version: string): [number, number, number] | null {
  const cleaned = version.trim().replace(/^v/i, '').split(/[-+]/)[0] ?? '';
  const parts = cleaned.split('.');
  if (parts.length !== 3) return null;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : NaN));
  const [major, minor, patch] = nums;
  if (
    major === undefined ||
    minor === undefined ||
    patch === undefined ||
    !Number.isInteger(major) ||
    !Number.isInteger(minor) ||
    !Number.isInteger(patch) ||
    major < 0 ||
    minor < 0 ||
    patch < 0
  ) {
    return null;
  }
  return [major, minor, patch];
}

/** Compares two semantic version strings, returning `-1`, `0`, or `1`. */
export function compareSemver(a: string, b: string): number {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) {
    return 0;
  }
  for (let i = 0; i < 3; i++) {
    const segA = parsedA[i] ?? 0;
    const segB = parsedB[i] ?? 0;
    if (segA < segB) return -1;
    if (segA > segB) return 1;
  }
  return 0;
}

/** Provides mobile client version requirements, maintenance mode state, and feature flags. */
@Injectable()
export class AppConfigService {
  getConfig(
    platform: 'ios' | 'android' = 'ios',
    currentVersion?: string,
  ): AppConfigResponseDto {
    const env = getMobileConfigEnv();
    const minSupportedVersion =
      platform === 'android' ? env.androidMin : env.iosMin;
    const latestVersion =
      platform === 'android' ? env.androidLatest : env.iosLatest;

    const forceUpdate = currentVersion
      ? compareSemver(currentVersion, minSupportedVersion) < 0
      : false;

    return {
      platform,
      minSupportedVersion,
      latestVersion,
      forceUpdate,
      maintenanceMode: env.maintenanceMode,
      maintenanceMessage: env.maintenanceMessage,
      featureFlags: {
        pushNotifications: true,
        guestCart: true,
        orderCancellation: true,
        mockPaymentsEnabled: getPaymentEnv().mockPaymentsEnabled,
      },
    };
  }
}
