# MTEcom Project Stack & Guardrails

- **Frontend Stack (STRICT):** Next.js 16 (App Router) + React 19 + TypeScript (strict) + **Tailwind CSS v4 + shadcn/ui (Radix/Base UI)** + TanStack Table + Recharts + `react-hook-form` + `zod` + `nuqs` + `openapi-fetch` + `jose` (`server-only`) + Embla Carousel + Framer Motion + `@dnd-kit` + Lucide + Sonner.
- **NEVER USE MUI (`@mui/*`, `@emotion/*`).** `_references/Zone_TypeScript_v4.5.1` and `_references/silah-next` are visual/UX references only. `_references/takaful-nextjs` is architectural reference only (`features/`, `shared/`, `openapi-fetch`, `jose`, `nuqs`, `vitest` + `msw`).
- **Theming:** Always use semantic CSS-variable tokens (`bg-background`, `bg-card`, `text-foreground`, `text-primary`, `border-border`, etc.) driven by `data-theme`. Never hardcode `bg-white`, `text-slate-900`, or arbitrary palette colors in themed surfaces.
- **Contract-First API:** Never hand-type backend response DTOs in the frontend. Generate types from NestJS OpenAPI (`contracts/openapi.json` → `src/shared/api/openapi.d.ts`).
- **Backend Invariants (`nestjs-api`):**
  - All money columns use `Decimal(10, 2)` — never `Float`.
  - All multi-row stock/coupon mutations use deterministic lock ordering (`ORDER BY id ASC FOR UPDATE`) inside `$transaction` to prevent deadlocks and overselling.
  - All critical state mutations require `Idempotency-Key` (`@Idempotent()`).
  - Never trust stale JWT membership claims; guards must check live DB/cached membership, vendor status, and granular permissions.
- **No Fake Data / Dead Controls:** Never render fabricated strikethrough prices (`price * 1.2`) or buttons without wired handlers.
