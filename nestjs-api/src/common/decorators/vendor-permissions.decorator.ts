import { SetMetadata } from '@nestjs/common';
import { VendorPermission } from '../constants/vendor-permissions';

export const VENDOR_PERMISSIONS_KEY = 'vendor_permissions';

export const RequireVendorPermissions = (...permissions: VendorPermission[]) =>
  SetMetadata(VENDOR_PERMISSIONS_KEY, permissions);
