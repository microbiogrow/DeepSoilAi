# Plan: Next.js 16 + ESLint 9 Upgrade (Post-Launch)

Upgrade the frontend to Next.js 16 and ESLint 9 to clear the 10 remaining `npm audit` highs. All are confined to build/dev tooling — none are runtime vulnerabilities. This is intentionally deferred until after launch to avoid destabilizing a working deployment.

## Steps

1. Create a dedicated branch: `chore/next16-eslint9-upgrade` off `main`

2. Upgrade core packages in `frontendv4/package.json`:
   - `next` → `^16.x` (latest stable)
   - `eslint` → `^9.x`
   - `eslint-config-next` → match next version
   - `@typescript-eslint/eslint-plugin` → `^8.x`
   - `@typescript-eslint/parser` → `^8.x`
   - `@next/eslint-plugin-next` → match next version

3. Migrate ESLint config: ESLint 9 drops `.eslintrc.json` in favor of flat config. Rename/convert to `eslint.config.js` following the [ESLint migration guide](https://eslint.org/docs/latest/use/configure/migration-guide).

4. Address any Next 16 breaking changes (`next.config.js` API changes, App Router behavioral updates, deprecated APIs).

5. Regenerate lockfile: `npm install` — confirm `npm audit` shows 0 highs.

6. Full validation: `npm run lint && npm test -- --ci --coverage --silent --passWithNoTests && npm run build:ci`

7. Open PR targeting `main`, review diff carefully before merging.

## Verification

- `npm audit` → 0 high/moderate
- All 93+ static pages still build
- Stripe routes present in build output
- CI pipeline green end-to-end

## Decisions

- Deferred until post-launch: avoids ESLint flat config migration surprising the build pipeline mid-release
- Scoped overrides were ruled out: npm doesn't support arbitrarily nested transitive overrides for packages constrained by `eslint-config-next`
- `glob`/`minimatch` global overrides were ruled out: they break Jest's `test-exclude` (confirmed in CI)
