# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **MTEcom** (especially cross-tenant data leakage, authentication/authorization bypass, SQL injection, stock-locking race conditions, or secret exposure), **please do not open a public GitHub issue**.

Instead, report it privately by:
1. Using GitHub's **Private Vulnerability Reporting** ("Report a vulnerability" in the repository's **Security** tab), or
2. Emailing the maintainer directly at **ahmadhalraie@gmail.com** with:
   - A clear description of the vulnerability and its impact.
   - Minimal reproduction steps or a proof-of-concept request/test.
   - The affected component (`nestjs-api`, `nextjs-app`, or `flutter-app`).

We aim to acknowledge reports within **72 hours** and coordinate a fix before public disclosure.

---

## Security Architecture Boundaries

- **Multi-Tenant Isolation:** Vendor-scoped queries use fail-closed `PrismaService.forVendor(vendorId)` scoping across all tenant-owned models, composite database foreign keys (`ProductVariant -> Product`), and per-vendor SKU uniqueness (`@@unique([vendorId, sku])`).
- **Authentication:** `nextjs-app` uses a server-only BFF pattern with `HttpOnly` cookies (no JWTs in `localStorage`). `flutter-app` uses secure platform storage with single-flight refresh token rotation and reuse detection.
- **Concurrency Integrity:** Checkout and inventory mutations use PostgreSQL `SELECT ... FOR UPDATE` row locking in deterministic ID order and database-backed `Idempotency-Key` deduplication.
- **Production Guards:** Mock payment providers are strictly forbidden when `NODE_ENV=production`, and `JWT_SECRET` enforces a minimum length of 32 characters.
