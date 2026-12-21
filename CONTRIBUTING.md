# Contributing to MTEcom

Thank you for contributing to **MTEcom**! All contributions are licensed under the project's [AGPL-3.0-only](./LICENSE) license.

---

## Local Setup

1. Follow the Quickstart in [README.md](./README.md) to set up PostgreSQL, `nestjs-api`, `nextjs-app`, and (optionally) `flutter-app`.
2. Copy `.env.example` to `.env` (in `nestjs-api/`) and `.env.local` (in `nextjs-app/`). Never commit `.env` or `.env.local` files or real credentials.

---

## Engineering Standards

### 1. Strict TypeScript (Zero `any`)
- Never use `any`, `as any`, `Record<string, any>`, or `@ts-ignore`.
- Use `unknown` + type guards or `zod` schemas for untrusted input.
- Define explicit interfaces and DTOs for all API endpoints and React components.

### 2. Multi-Tenant Isolation (Mandatory)
- Every vendor-scoped backend service method **must** query and mutate through `this.prisma.forVendor(vendorId)` or `this.prisma.vendorTransaction(vendorId, fn)`.
- Public storefront, buyer, checkout, and platform admin routes must explicitly use unscoped `this.prisma` with appropriate status/role filters.
- Any vendor-scoped raw SQL (`$queryRaw` / `$executeRaw`) **must** bind `"vendorId" = ${vendorId}` in its `WHERE` clause.
- For child tables without a `vendorId` column (`ProductImage`, `OrderItem`, `PurchaseOrderItem`, `StockTransferItem`, `ShipmentEvent`), always verify/lock the parent record via `forVendor(vendorId)` in the same transaction first.
- Add negative cross-tenant tests for any new vendor-scoped feature.

### 3. OpenAPI Contract Sync
Whenever you change a NestJS controller route, query parameter, or DTO:
1. Run `pnpm run openapi:export` in `nestjs-api/`.
2. Run `pnpm run api:sync` in `nextjs-app/`.
3. Verify `pnpm run api:check` passes in `nextjs-app/`.

### 4. Security & Secrets
- Never expose server secrets, tokens, or internal headers in `nextjs-app` client components (`pnpm run check:secrets` enforces this).
- Never commit API keys, `.env` files, local IDE configs, or coverage reports.

---

## Pull Request Checklist

Before opening a PR, run the relevant verification gates:

- **Backend (`nestjs-api`):**
  - `pnpm run ts`
  - `pnpm exec eslint "{src,apps,libs,test}/**/*.ts"`
  - `pnpm test`
  - `pnpm run test:e2e`
- **Web (`nextjs-app`):**
  - `pnpm run api:check`
  - `pnpm run check`
  - `pnpm run build`
- **Mobile (`flutter-app`):**
  - `flutter analyze`
  - `flutter test`
