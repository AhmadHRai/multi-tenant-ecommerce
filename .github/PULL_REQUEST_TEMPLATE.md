## Summary
Describe what this PR changes and why.

## Affected Apps
- [ ] `nestjs-api`
- [ ] `nextjs-app`
- [ ] `flutter-app`

## Checklist
- [ ] Zero `any` / `@ts-ignore` introduced
- [ ] All vendor-scoped queries/mutations use `PrismaService.forVendor(vendorId)` / `vendorTransaction`
- [ ] Any vendor-scoped raw SQL explicitly filters by `"vendorId"`
- [ ] OpenAPI contract synced (`openapi:export` + `nextjs-app` `api:sync` / `api:check`) if API changed
- [ ] Relevant unit, E2E, and negative cross-tenant tests added and passing
- [ ] No secrets, `.env` files, or local machine paths included
