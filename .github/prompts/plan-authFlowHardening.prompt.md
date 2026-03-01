## Plan: Harden Auth Flow Against Infinite Loading

The "Loading" screen that never resolves has multiple root causes: missing fetch timeouts that let promises hang forever, periodic revalidation that resets UI to loading state, duplicate auth calls racing against each other, and providers that fire before auth is confirmed. This plan addresses every failure mode discovered across the 6 auth-critical files, ordered by impact.

**Steps**

### Phase 1: Eliminate Hanging Promises (CRITICAL)

1. **Add AbortController timeout to `/api/users/me` fetch in auth provider** — In [client-auth-provider.tsx](frontendv4/src/components/providers/client-auth-provider.tsx#L57), the `fetchUserProfile` function calls `fetch('/api/users/me')` with **no timeout**. If the backend hangs, `setLoading(false)` in the `finally` block never fires, trapping the user on `Loading...` forever. Add an 8-second `AbortController` (matching the `authTimeout` in `AppLayoutClient`), and on abort, set `profile` to null and `loading` to false.

2. **Add AbortController timeout to the backend proxy call in `/api/users/me` route handler** — In [route.ts](frontendv4/src/app/api/users/me/route.ts#L53), the server-side `fetch(backendUrl)` has no timeout. If `INTERNAL_BACKEND_API_URL` is unresponsive, the Next.js route handler hangs, which cascades to the client. Add a 10-second `AbortController`. On timeout, fall through to the existing `buildMinimalProfile()` synthesis path so the client still gets a usable response.

3. **Auto-redirect after auth timeout in `AppLayoutClient`** — In [AppLayoutClient.tsx](frontendv4/src/components/layouts/AppLayoutClient.tsx#L145), the 8-second `authTimeout` currently only shows a small text link. Change it to **automatically redirect** to `/login?session_invalid=true` after 12 seconds (a secondary hard cutoff beyond the 8-second notice), so users are never permanently stuck on the loading screen even if all other defenses fail.

### Phase 2: Prevent Periodic Revalidation From Flashing Loading Screen (HIGH)

4. **Add `isInitialLoad` ref to auth provider** — In [client-auth-provider.tsx](frontendv4/src/components/providers/client-auth-provider.tsx#L165), the 5-minute `setInterval` calls `validateSession()`, which calls `setLoading(true)` implicitly at the start (it doesn't, but it does call `setUser(null)` + `setProfile(null)` on failure paths). If a transient network error hits during a periodic check, the user's UI flashes the loading screen or redirects to login. Add an `isInitialLoadRef` that starts `true`, gets set to `false` after the first `validateSession` completes, and guards periodic revalidation so it silently updates state without touching `loading` or triggering redirect effects. On periodic failure, log but preserve existing `user`/`profile` state.

### Phase 3: Eliminate Duplicate Auth Fetches (HIGH)

5. **Migrate `SubscriptionProvider` from `useSecureAuth` to `useAuth`** — In [SubscriptionContext.tsx](frontendv4/src/context/SubscriptionContext.tsx#L65), the provider uses `useSecureAuth()` which independently calls `GET /api/auth/session`, creating a second auth fetch racing against the one in `ClientSideAuthProvider`. Replace `useSecureAuth()` with `useAuth()` from `client-auth-provider`, using `profile` (or `user`) to gate the entitlement fetch. This eliminates an unnecessary network round-trip on every page load and removes a class of race conditions where two auth calls return inconsistent results.

### Phase 4: Guard Providers Behind Auth (MEDIUM)

6. **Wrap `SubscriptionProvider` and `SettingsProvider` inside `AuthGuard`** — In [client-providers.tsx](frontendv4/src/components/providers/client-providers.tsx#L22), both `SubscriptionProvider` and `SettingsProvider` sit above `AppLayout`/`AuthGuard` in the React tree, meaning they fire API calls before auth is confirmed. Wrap them inside `AuthGuard` (which already exists at [AuthGuard.tsx](frontendv4/src/components/auth/AuthGuard.tsx)) so they only initialize after `loading === false && profile !== null`. This prevents wasted API calls and potential errors for unauthenticated users.

### Phase 5: Hardened `fetchUserProfile` Retry Logic (MEDIUM)

7. **Fix missing `setLoading(false)` edge in profile retry path** — In [client-auth-provider.tsx](frontendv4/src/components/providers/client-auth-provider.tsx#L70-L88), when the profile has missing essential fields and `allowRefresh` is true, the code does `POST /api/auth/session` then recursively calls `fetchUserProfile(userId, false)`. If the POST itself throws (network error), the `catch` on line 82 logs but then falls through to `setProfile(null)` at line 86 and `return` at line 87 — but `setLoading(false)` in the `finally` at line 99 **does fire** for both inner and outer calls. However, add explicit defensive `setLoading(false)` after `setProfile(null)` on line 86 to eliminate any ambiguity, and add timeout to the `POST /api/auth/session` refresh call at line 73.

### Phase 6: Production Logging Cleanup (LOW)

8. **Gate sensitive console logs behind dev mode** — In [login/page.tsx](frontendv4/src/app/login/page.tsx#L221-L231), email and password input change events are logged on every keystroke. Wrap these in `process.env.NODE_ENV === 'development'` guards.

### Phase 7: Auth Flow Integration Tests (LOW)

9. **Add test coverage for critical auth paths** — Create a test file at `frontendv4/src/tests/auth/auth-flow.test.ts` covering:
   - `validateSession` happy path → `setLoading(false)` called, `profile` populated
   - `validateSession` with backend timeout → `setLoading(false)` called within 8s
   - `fetchUserProfile` with missing essential fields → retry once then settle
   - `AppLayoutClient` auto-redirect after timeout
   - Middleware `session_invalid` bypass for authenticated users

**Verification**
- `npm run build` in frontendv4 passes with zero errors
- Manual test: kill backend process, attempt login → verify Loading screen auto-redirects to login after 12 seconds (not stuck forever)
- Manual test: login with valid credentials → verify single `/api/auth/session` call in Network tab (not two)
- Manual test: periodic revalidation during session → verify no Loading screen flash
- Run new auth-flow tests: `npx jest src/tests/auth/auth-flow.test.ts`

**Decisions**
- Auto-redirect timeout set to 12 seconds (8s notice + 4s grace) rather than 8s, to avoid premature redirect during slow but succeeding auth
- `SubscriptionProvider` migrated to `useAuth()` rather than keeping `useSecureAuth()` — eliminates duplicate auth fetch at the cost of tighter coupling to `ClientSideAuthProvider`
- `AuthGuard` wraps `SubscriptionProvider`/`SettingsProvider` rather than moving them below `AppLayoutClient` — this preserves the existing layout tree while preventing premature provider initialization
- Profile fetch timeout set to 8 seconds client-side, 10 seconds server-side, creating a cascading timeout where client gives up before server does
