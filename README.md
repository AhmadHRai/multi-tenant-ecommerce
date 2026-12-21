# MTEcom

**Open-source, self-hostable multi-vendor marketplace, merchant ERP, and dual-mode mobile suite.**

MTEcom is a disciplined **modular monolith** built for real-world multi-vendor commerce with zero corporate lock-in. It ships with a hardened NestJS + PostgreSQL backend, a Next.js App Router storefront + merchant ERP + platform admin console, and a Flutter Buyer + Merchant mobile application.

> **License:** [GNU Affero General Public License v3.0 (AGPL-3.0-only)](./LICENSE) — 100% free to self-host, customize, and contribute to; any modified network/SaaS deployment must share its source under AGPLv3.

---

## Architecture Overview

```mermaid
flowchart LR
  Web["Next.js 16 Web App\n(Storefront · Merchant ERP · Admin)"] -->|BFF HttpOnly Cookies| API
  Mobile["Flutter 3.38 Mobile App\n(Buyer + Merchant Shells)"] -->|JWT + Refresh Rotation| API
  API["NestJS 11 Modular Monolith\n(OpenAPI · Tenant-Scoped Prisma 7)"] --> PG[(PostgreSQL)]
  API --> Storage["Local / S3-Compatible Storage"]
  API --> Outbox["Transactional Outbox\n(Email · Push · Notifications)"]
```

### Applications

| Directory | Stack | Responsibilities |
| --- | --- | --- |
| `nestjs-api/` | NestJS 11, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL, Swagger/OpenAPI, Jest | Multi-tenant API (`127` endpoints), per-vendor SKU & RBAC, `FOR UPDATE` stock locking, `@Idempotent()` mutations, transactional outbox (`FOR UPDATE SKIP LOCKED`), ERP fulfillment & analytics |
| `nextjs-app/` | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Radix UI, `openapi-fetch`, Vitest, Playwright | Public marketplace & vendor storefronts (`/[vendorSlug]` + optional wildcard subdomains), Zero-Trust BFF cookie auth (`server-only`), Merchant ERP dashboard, Storefront Theme & Section Builder, Platform Admin console |
| `flutter-app/` | Flutter 3.38, Dart 3.10+, `flutter_bloc`, `go_router`, `dio`, `get_it`, `fpdart` | Unified Buyer + Merchant mobile app, secure token storage with single-flight refresh, typed JSON parsing, Arabic/English localization |

---

## Core Engineering Highlights

- **Fail-Closed Multi-Tenant Isolation:** All 13 tenant-owned database models are enforced through `PrismaService.forVendor(vendorId)` / `vendorTransaction(vendorId, fn)` (Prisma `$extends`), backed by composite database constraints (`ProductVariant` `(productId, vendorId)` FK and `@@unique([vendorId, sku])`), raw SQL `vendorId` guards, and negative cross-tenant E2E tests.
- **Concurrency & Idempotency:** Multi-vendor cart checkout uses sorted `SELECT ... FOR UPDATE` row locking to prevent overselling and deadlocks, atomic coupon usage increments, and database-backed `Idempotency-Key` replay protection.
- **Contract-First API:** NestJS exports a canonical OpenAPI spec (`nestjs-api/contracts/openapi.json`), which `nextjs-app` compiles into strict TypeScript types (`pnpm run api:sync` / `pnpm run api:check`) with zero `any`.
- **Merchant ERP:** Multi-warehouse inventory (`onHand`, `reserved`, `incoming`), immutable `StockMovement` ledger, suppliers, purchase orders with weighted-average COGS receiving, inter-warehouse stock transfers, shipments & tracking timelines, and revenue/COGS analytics.

---

## Quickstart (Local Development)

### Prerequisites
- **Node.js** 22+ and **pnpm** 9+
- **PostgreSQL** 15+
- **Flutter** 3.38+ *(only if running `flutter-app`)*

### 1. Backend (`nestjs-api`)

```bash
cd nestjs-api
cp .env.example .env
# Edit .env with your local DATABASE_URL and a >=32-char JWT_SECRET

pnpm install
pnpm prisma generate
pnpm prisma migrate deploy
pnpm prisma db seed
pnpm run start:dev
```

API runs at `http://localhost:3000` (Swagger docs at `http://localhost:3000/api/docs` in development).

### 2. Web App (`nextjs-app`)

```bash
cd nextjs-app
cp .env.example .env.local
# Edit .env.local with API_BASE_URL=http://localhost:3000

pnpm install
pnpm run dev
```

Web app runs at `http://localhost:3001`.

### 3. Mobile App (`flutter-app`)

```bash
cd flutter-app
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000
```

---

## Seeded Demo Accounts (Development Only)

After running `pnpm prisma db seed` in `nestjs-api`:

| Role | Email | Password |
| --- | --- | --- |
| Platform Admin | `admin@platform.local` | `Admin1234!` |
| Platform Ops | `ops@platform.local` | `Ops1234!` |
| Vendor Owner | `vendor@example.local` | `Vendor1234!` |
| Buyer | `buyer@example.local` | `Buyer1234!` |

*(Verify exact seeded accounts in `nestjs-api/prisma/seed.ts`.)*

---

## Verification & Quality Gates

### Backend (`nestjs-api`)
```bash
pnpm run ts                                      # Strict TypeScript check
pnpm exec eslint "{src,apps,libs,test}/**/*.ts"  # Lint check
pnpm test                                        # Unit tests
pnpm run test:e2e                                # E2E + concurrency & tenant-isolation tests
pnpm run openapi:export                          # Export OpenAPI contract
```

### Web (`nextjs-app`)
```bash
pnpm run api:check   # Verify OpenAPI client is in sync with nestjs-api
pnpm run check       # TypeScript + ESLint + client secret scan + Vitest
pnpm run build       # Production Next.js build
```

### Mobile (`flutter-app`)
```bash
flutter analyze
flutter test
```

---

## Contributing & Security

- Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.
- Please report security vulnerabilities privately via [SECURITY.md](./SECURITY.md).
- Community participation is governed by our [Code of Conduct](./CODE_OF_CONDUCT.md).

---

## License

Copyright (c) 2026 Ahmad Alrai and MTEcom contributors.

This project is licensed under the **GNU Affero General Public License v3.0 (AGPL-3.0-only)** — see [LICENSE](./LICENSE) for the full text.
