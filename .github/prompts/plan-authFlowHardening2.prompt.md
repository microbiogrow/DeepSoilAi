## Plan: Fix Backend Proxy Errors & Harden Auth Flow

**TL;DR** — After recent auth flow hardening work (Phases 1-6 of the original plan are mostly implemented), the `/account-overview` dashboard shows "Backend proxy error" on every activity card and evolution state. The root cause is the middleware proxy at [middleware.ts#L274](frontendv4/src/middleware.ts#L274) — it has **no timeout/AbortController**, no retry logic, and no graceful degradation. When the backend is slow or unreachable, all 4+ simultaneous API calls through the middleware fail with a 502. Compounding this: (1) 4 components independently call `getUserActivities` with identical params, (2) `makeSecureApiRequest` has no retry for transient 502s, (3) half the error-displaying cards have no retry button, and (4) the `next.config.mjs`/`next.config.js` dual file means the fallback rewrite proxy is silently inactive.

**Steps**

### Phase A: Fix the Middleware Proxy (CRITICAL — eliminates the 502 cascade)

1. **Add AbortController timeout to middleware proxy fetch** — In [middleware.ts](frontendv4/src/middleware.ts#L274), the `fetch(backendUrl, {...})` has no timeout. Add a 15-second `AbortController`. On abort, return a JSON response `{ error: 'Backend request timed out' }` with status 504 (gateway timeout) instead of hanging indefinitely. This prevents the browser from accumulating stuck requests when the backend is slow.

2. **Add a single retry on transient 5xx in the middleware proxy** — After the initial fetch at [middleware.ts#L274](frontendv4/src/middleware.ts#L274), if the response status is 502/503/504, retry once with a 200ms delay (matching the pattern already used in `getSecureUserContext` at [secure-session.ts#L117-122](frontendv4/src/lib/auth/secure-session.ts#L117-L122)). This handles transient backend restarts and cold starts gracefully.

3. **Add a backend health pre-check with circuit breaker** — Add a simple in-memory circuit breaker in the middleware file that tracks consecutive backend failures. After 3 consecutive failures within 30 seconds, skip proxy attempts for 10 seconds and immediately return a cached "Service temporarily unavailable" 503 response. This prevents thundering herd problems when the backend is down. Reset on first successful response.

### Phase B: Deduplicate Activity Fetches (HIGH — eliminates 3 of 4 redundant calls)

4. **Create a shared `UserActivityProvider` context** — Create a new file at `frontendv4/src/context/UserActivityContext.tsx` that calls `getUserActivities({ limit: 100 })` once and provides the result to all child components. The provider should:
   - Sit inside `AuthGuard` in [client-providers.tsx](frontendv4/src/components/providers/client-providers.tsx#L93) (after `XyloEvolutionProvider`)
   - Use `useAuth()` to gate on `profile?.id`
   - Expose `{ activities, isLoading, error, refresh }` via React context
   - Include a stale-while-revalidate pattern: keep last successful data while refetching

5. **Migrate all 4 activity-consuming components to use the shared provider** — Update:
   - [AccountAnalyticsSection.tsx](frontendv4/src/components/account-overview/AccountAnalyticsSection.tsx) — consume from context, remove direct `getUserActivities` call
   - [ActivityLog.tsx](frontendv4/src/components/account-overview/ActivityLog.tsx) — consume from context, slice to `limit: 3` locally
   - [CompostActivityCard.tsx](frontendv4/src/components/account-overview/CompostActivityCard.tsx) — consume from context, remove direct call
   - [SamplesActivityCard.tsx](frontendv4/src/components/account-overview/SamplesActivityCard.tsx) — consume from context, remove direct call

### Phase C: Add Retry to `makeSecureApiRequest` (HIGH — resilience for ALL API calls)

6. **Add single-retry with backoff to `makeSecureApiRequest`** — In [secure-session.ts#L225-270](frontendv4/src/lib/auth/secure-session.ts#L225-L270), after the `fetch()` call, check if `response.status` is 502/503/504. If so, wait 300ms and retry once. Return the retry response regardless of status. This gives all API callers (not just activities) automatic resilience to transient backend errors without requiring changes to every individual caller.

### Phase D: Consistent Error UX Across All Dashboard Cards (MEDIUM)

7. **Add retry buttons to ActivityLog, AccountAnalyticsSection, and RecentGardenActivityFeed** — Currently only [CompostActivityCard.tsx](frontendv4/src/components/account-overview/CompostActivityCard.tsx#L157-L166) and [SamplesActivityCard.tsx](frontendv4/src/components/account-overview/SamplesActivityCard.tsx#L91-L100) have retry buttons. Add the same pattern to:
   - [AccountAnalyticsSection.tsx](frontendv4/src/components/account-overview/AccountAnalyticsSection.tsx#L137) — add retry button below error text
   - [ActivityLog.tsx](frontendv4/src/components/account-overview/ActivityLog.tsx#L133) — add retry button below error text
   - [RecentGardenActivityFeed.tsx](frontendv4/src/components/account-overview/RecentGardenActivityFeed.tsx#L68) — add retry button below error text

8. **Standardize error styling** — Change [RecentGardenActivityFeed.tsx#L68](frontendv4/src/components/account-overview/RecentGardenActivityFeed.tsx#L68) from `text-red-600` to `text-destructive` to match all other cards.

9. **Map backend errors to user-friendly messages** — In the shared `UserActivityProvider` (or in `getUserActivities` at [activity.ts#L76](frontendv4/src/lib/api/activity.ts#L76)), map known error patterns:
   - "Backend proxy error" / HTTP 502 → "Service temporarily unavailable. Please try again in a moment."
   - Timeout → "Request timed out. Please check your connection and retry."
   - 401 → "Session expired. Please log in again."

### Phase E: Resolve `next.config` Conflict (MEDIUM — eliminates silent config override)

10. **Delete `next.config.mjs` and keep only `next.config.js`** — Both [next.config.js](frontendv4/next.config.js) and [next.config.mjs](frontendv4/next.config.mjs) exist. Next.js uses `.mjs` when both are present, which means the `.js` with its fallback rewrite rules (the safety net for routes not caught by middleware) is **silently ignored**. The `.mjs` only has a redirect from `/services` to `/pricing` and image config — merge those into `next.config.js` and delete `.mjs`.

### Phase F: Complete Remaining Items from Original Plan (LOW)

11. **Gate sensitive console logs behind dev mode** — In [login/page.tsx](frontendv4/src/app/login/page.tsx), wrap email/password keystroke logging in `process.env.NODE_ENV === 'development'` guards.

12. **Add auth flow integration tests** — Create `frontendv4/src/tests/auth/auth-flow.test.ts` covering:
    - Middleware proxy timeout → returns 504 within 15s
    - Middleware retry on 502 → retries once, returns second response
    - `makeSecureApiRequest` retry on 502 → retries once, returns second response
    - `UserActivityProvider` deduplication → only 1 network call for 4 consumers
    - Circuit breaker behavior → after 3 failures, returns 503 immediately

**Verification**
- `npm run build` in frontendv4 passes with zero errors
- Manual test: On account-overview after login, verify Network tab shows **1** call to `/api/user/activities` (not 4)
- Manual test: Briefly stop backend → verify dashboard shows "Service temporarily unavailable" with retry button (not raw "Backend proxy error")
- Manual test: Restart backend → click Retry → verify activity cards populate correctly
- Manual test: Confirm no `next.config.mjs` exists, only `.js` with merged config
- Run integration tests: `npx jest src/tests/auth/auth-flow.test.ts`

**Decisions**
- Middleware proxy timeout: 15 seconds (longer than the 10s used in `/api/users/me` route handler, accounting for potentially slower data queries)
- Circuit breaker: 3 failures / 30s window → 10s cooldown (conservative to avoid false positives during deploys)
- Single retry pattern: 200-300ms delay, matching existing `getSecureUserContext` pattern — not exponential backoff (too complex for middleware)
- Shared activity provider over SWR/React Query: avoids adding a dependency, keeps patterns consistent with existing `XyloEvolutionProvider`
- Delete `.mjs` rather than `.js`: the `.js` has the critical rewrite/fallback rules; the `.mjs` content is minimal and easily merged
