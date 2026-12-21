export interface VendorCoupon {
  readonly id: string;
  readonly vendorId: string;
  readonly code: string;
  readonly type: 'percentage' | 'fixed';
  readonly value: number | string;
  readonly minSubtotal?: number | string | null;
  readonly startsAt?: string | null;
  readonly expiresAt?: string | null;
  readonly maxUses?: number | null;
  readonly usesCount: number;
  readonly isActive: boolean;
  readonly createdAt: string;
}

export interface VendorReview {
  readonly id: string;
  readonly rating: number;
  readonly title?: string | null;
  readonly body?: string | null;
  readonly status: 'published' | 'flagged' | 'removed' | string;
  readonly moderatedByPlatform?: boolean;
  readonly moderationReason?: string | null;
  readonly createdAt: string;
  readonly user?: {
    readonly id: string;
    readonly name?: string | null;
    readonly email?: string;
  } | null;
  readonly product?: {
    readonly id: string;
    readonly title: string;
  } | null;
}
