# Xylo Chat Stream — Full Request Trace & Diagnosis

## The Request Chain (6 hops)

```
Browser (client JS)
  → POST /api/xylo/stream (relative URL, credentials: include)
    → Nginx (deepsoil.ai:443 → 127.0.0.1:3000)
      → Next.js Middleware (src/middleware.ts)
        → Next.js App Router (src/app/api/xylo/stream/route.ts)
          → xylo-service container (http://xylo-service:8100/api/xylo/stream)
            → Express middleware chain:
                1. authenticateToken  ← extracts JWT, sets req.user
                2. authorizeLlmRequest ← checks plan + provider entitlements
                3. upload.none()       ← multer (no-op for JSON)
                4. stream handler      ← calls LLM, sends SSE tokens
```

---

## What We Fixed

### Fix 1: Middleware Bypass (DONE ✅)
- **File**: `DSAI_Frontend/src/middleware.ts` line ~270
- **Problem**: The Next.js middleware intercepts ALL `/api/*` requests and proxies them directly to the old backend (`backend-prod:8000`). The exclusion list did NOT include `/api/xylo/*`. So every xylo request was sent to the OLD backend, which doesn't have the xylo handlers anymore.
- **Fix**: Added `!pathname.startsWith('/api/xylo/')` and `pathname !== '/api/xylo'` to the exclusion list.
- **Status**: DEPLOYED AND WORKING. Requests now reach xylo-service (confirmed by xylo container logs showing JWT verification).

### Fix 2: Static Generation Errors (DONE ✅)  
- **Files**: All 13 `DSAI_Frontend/src/app/api/xylo/*/route.ts` files
- **Problem**: Build failed because route handlers use `cookies()` which can't run during static page generation.
- **Fix**: Added `export const dynamic = 'force-dynamic';` to all xylo route files.
- **Status**: DEPLOYED.

---

## What's Still Broken (from browser console screenshot)

### Problem 1: `/api/xylo/stream` → 403 Forbidden
- **Where it breaks**: xylo-service, `authorizeLlmRequest` middleware (`MBG_xylo/src/middleware/authz.ts`)
- **What happens**: 
  1. `authenticateToken` passes ✅ (logs confirm JWT verified)
  2. `authorizeLlmRequest` runs next
  3. It calls `getUserPlan(userId)` → queries Supabase `profiles` table
  4. If not admin, it calls `getUserEntitlements(authHeader)` → HTTP GET to `http://backend-prod:8000/api/users/me/entitlements`
  5. It checks if the requested `llm_provider` is in the user's `entitlements.llm_providers[]` array
  6. If not found → **403 denied**
- **Root cause options**:
  - A) The backend `/api/users/me/entitlements` returns an empty `llm_providers` array for this user
  - B) The frontend sends a provider ID that doesn't match what the backend returns (e.g. `anthropic_claude-3-5-haiku-20241022` vs `anthropic-haiku`)
  - C) The `getUserEntitlements` HTTP call to backend-prod fails/times out, defaults to empty array

### TO DIAGNOSE (run after sending a chat message):
```bash
# 1. Check what authorizeLlmRequest is doing (after deploying debug logging):
docker logs deepsoil_xylo_prod --since 30s 2>&1 | grep "\[Authz\]"

# 2. Check what entitlements the backend ACTUALLY returns for this user:
docker exec deepsoil_xylo_prod curl -s http://backend-prod:8000/api/users/me/entitlements \
  -H "Authorization: Bearer <paste-a-real-jwt-here>" | python3 -m json.tool

# 3. Check what provider the frontend is sending:
# (look in browser DevTools → Network → click the /api/xylo/stream request → Request Payload)
```

### Problem 2: `/api/xylo/evolution/state` → 500 Internal Server Error
- **Separate issue**: The evolution state endpoint is crashing. Likely a missing database table, column, or env var in xylo-service.
- **Lower priority**: This is the evolution/gamification system, not the chat.

---

## Files That Matter

| File | Role |
|------|------|
| `DSAI_Frontend/src/middleware.ts` | Intercepts /api/* and proxies to backend. Must EXCLUDE /api/xylo/* |
| `DSAI_Frontend/src/app/api/xylo/stream/route.ts` | Next.js proxy route. Reads cookies → gets JWT → forwards to xylo-service |
| `DSAI_Frontend/src/lib/api/xyloApi.ts` | Client-side API calls (`sendMessageStream`, `sendMessage`) |
| `DSAI_Frontend/src/components/features/xylo/XyloChatInterface.tsx` | Chat UI component, decides streaming vs non-streaming |
| `MBG_xylo/src/middleware/authenticateToken.ts` | Verifies JWT locally using SUPABASE_JWT_SECRET |
| `MBG_xylo/src/middleware/authz.ts` | **THE CURRENT BLOCKER** — `authorizeLlmRequest` checks provider entitlements |
| `MBG_xylo/src/lib/userClient.ts` | HTTP client that calls backend for entitlements (`MAIN_BACKEND_URL`) |
| `MBG_xylo/src/routes/xylo.ts` | Stream handler — calls `dispatchLlmRequestStream()` |
| `MBG_xylo/src/services/llmDispatcher.ts` | Dispatches to Anthropic/OpenAI/Ollama |

---

## Immediate Next Step

The 403 means `authorizeLlmRequest` is rejecting the provider. We need to know:

1. **What provider is the frontend sending?** (Browser Network tab → Request Payload of the stream request)
2. **What providers does the backend say the user is entitled to?** (run the curl command above)
3. Are they mismatched?

Once we know those two values, the fix is either:
- Fix the provider ID mapping so they match
- Fix the entitlements endpoint to return the correct providers
- Or if the entitlements call is failing entirely, fix the HTTP call from xylo to backend
