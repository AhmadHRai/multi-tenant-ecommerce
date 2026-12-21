---
trigger: always_on
---

# Absolute TypeScript Strictness (Zero `any` Policy)

- **Zero Tolerance for `any`**: Never use `any`, `as any`, `Record<string, any>`, or loose casts anywhere in the project. Any `any` is considered a build failure.
- **Strict Data Narrowing**: Use `unknown` for external or dynamic data, and narrow shapes safely using TypeScript type guards (`typeof`, `instanceof`, custom predicates) or runtime validation (e.g. `zod` schemas).
- **Explicit Interfaces & Contracts**: Always define explicit interfaces and return types for all React components, custom hooks, Server Actions, utility functions, and API handlers.
- **Ambient Module Augmentation**: Extend third-party library types (e.g., NextAuth in `src/types/next-auth.d.ts` or MUI themes) cleanly via module augmentation instead of casting instances with `as any`.
- **Discriminated Unions**: Model multi-state workflows (e.g., API loading/success/failure states, modal modes, role contexts) with discriminated unions rather than multiple nullable or boolean flags.
- **No `@ts-ignore`**: Never silence compiler errors using `@ts-ignore`. Fix the underlying type signature or use `@ts-expect-error` with an explicit reason only if an external library type is fundamentally broken.
