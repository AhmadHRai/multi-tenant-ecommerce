/**
 * Attaches `forVendor` and `vendorTransaction` passthrough mocks onto a plain
 * `PrismaService` unit-test double so vendor-scoped services can be unit tested
 * without instantiating a live PrismaClient.
 */
export function attachVendorScopingMock<T extends object>(
  prismaMock: T,
  txMock?: object,
): T & {
  forVendor: jest.Mock;
  vendorTransaction: jest.Mock;
} {
  const target = prismaMock as T & {
    forVendor?: jest.Mock;
    vendorTransaction?: jest.Mock;
  };
  target.forVendor = jest.fn(() => prismaMock);
  target.vendorTransaction = jest.fn(
    (_vendorId: string, fn: (tx: object) => Promise<unknown>) =>
      fn(txMock ?? prismaMock),
  );
  return target as T & {
    forVendor: jest.Mock;
    vendorTransaction: jest.Mock;
  };
}
