export interface VendorRoleItem {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string | null;
  readonly isSystem: boolean;
  readonly permissions: readonly string[];
}

export interface VendorMemberItem {
  readonly id: string;
  readonly vendorId: string;
  readonly userId: string;
  readonly roleId: string;
  readonly status: 'active' | 'invited' | 'suspended' | string;
  readonly createdAt: string;
  readonly user: {
    readonly id: string;
    readonly name?: string | null;
    readonly email: string;
  };
  readonly role: VendorRoleItem;
}
