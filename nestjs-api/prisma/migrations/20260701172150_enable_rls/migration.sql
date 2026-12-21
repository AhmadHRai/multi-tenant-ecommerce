-- Enable Row-Level Security on tenant-scoped tables
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Coupon" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VendorMember" ENABLE ROW LEVEL SECURITY;

-- Create policies for tenant-scoped tables
-- These policies enforce that if 'app.current_vendor_id' is set in the transaction,
-- the query can only read/write records for that specific vendor.
-- If the setting is missing (e.g. public storefront), the policy evaluates to true and bypasses filtering.

CREATE POLICY product_isolation_policy ON "Product"
FOR ALL
USING (
  current_setting('app.current_vendor_id', true) IS NULL
  OR current_setting('app.current_vendor_id', true) = ''
  OR "vendorId" = current_setting('app.current_vendor_id', true)
);

CREATE POLICY order_isolation_policy ON "Order"
FOR ALL
USING (
  current_setting('app.current_vendor_id', true) IS NULL
  OR current_setting('app.current_vendor_id', true) = ''
  OR "vendorId" = current_setting('app.current_vendor_id', true)
);

CREATE POLICY coupon_isolation_policy ON "Coupon"
FOR ALL
USING (
  current_setting('app.current_vendor_id', true) IS NULL
  OR current_setting('app.current_vendor_id', true) = ''
  OR "vendorId" = current_setting('app.current_vendor_id', true)
);

CREATE POLICY vendormember_isolation_policy ON "VendorMember"
FOR ALL
USING (
  current_setting('app.current_vendor_id', true) IS NULL
  OR current_setting('app.current_vendor_id', true) = ''
  OR "vendorId" = current_setting('app.current_vendor_id', true)
);