# Cloud Team: Critical Backend Issues

**Date:** February 18, 2026  
**Issues:** 
1. JWT authentication failing with `403 INVALID_TOKEN`
2. **NEW:** Database schema missing `public.soil_samples` table (500 error)

---

## ⚠️ CRITICAL: Backend Code Bug - Wrong Table Name (NEW)

**Error:** `500 — INTERNAL_ERROR: relation "public.soil_samples" does not exist (auth: api-key)`

**Root Cause:** The `/sync/delta` endpoint is querying the wrong table name.

**Issue:**
- ❌ Your code queries: `public.soil_samples` (doesn't exist)
- ✅ Correct table name: `public.samples` (confirmed exists in database)

**Fix Required:**
Update your `/sync/delta` endpoint SQL query from:
```sql
-- ❌ CURRENT (WRONG)
SELECT * FROM public.soil_samples WHERE ...
```

To:
```sql
-- ✅ CORRECT
SELECT * FROM public.samples WHERE ...
```

**Evidence:**
- Database screenshot confirms `samples` table exists
- No `soil_samples` table found in schema
- This is a hardcoded table name error in backend code

**Required Actions:**
1. Update `/sync/delta` endpoint to query `public.samples` instead of `public.soil_samples`
2. Search codebase for all references to `soil_samples` and replace with `samples`
3. Test the endpoint with curl: `curl -H "Authorization: ApiKey <key>" https://api.deepsoilai.com/v1/sync/delta?since=1970-01-01T00:00:00.000Z&limit=10`

---

## Current Situation (JWT Auth)

The Desktop app is successfully:
1. ✅ Logging in via Supabase Auth
2. ✅ Receiving a valid JWT from Supabase
3. ✅ Sending the JWT to cloud backend `/sync/delta` endpoint

The cloud backend is:
1. ✅ Receiving the JWT (confirmed by `auth: jwt` in error logs)
2. ❌ Rejecting it with `403 INVALID_TOKEN`
3. ✅ API key fallback works (Desktop automatically retries with API key)
4. ❌ Database query fails with missing table error

---

## Questions for Cloud Team

### 1. JWT Validation Configuration
**Q:** What JWT validation library/method are you using for `/sync/delta`?
- Are you validating the signature against Supabase's public key?
- Which claims are you checking (iss, aud, exp, sub)?
- What's the expected `aud` (audience) claim value?

### 2. JWT Claims Requirements
**Q:** What specific claims must be present in the JWT for it to be accepted?
- Required: `sub`, `email`, `exp`, `iss`, `aud`?
- Optional: `app_metadata.organization_id`, `app_metadata.farm_id`, `role`?
- Are there any custom claims you're checking that might be missing?

### 3. Supabase Configuration
**Q:** Are you correctly configured to accept JWTs from our Supabase instance?
- Supabase JWT Secret/Public Key: Do you have the correct value?
- Supabase Project URL: Is it whitelisted in your JWKS/issuer config?
- JWT Issuer (`iss`): What value do you expect? (Should match Supabase project URL)

### 4. Token Expiry & Timing
**Q:** Are you checking token expiration with clock skew tolerance?
- Desktop uses Supabase's default 60-minute token expiry
- Is there a clock sync issue causing premature rejection?
- Do you allow for clock skew (e.g., ±5 minutes)?

### 5. Error Response Details
**Q:** Can you add more detail to the `INVALID_TOKEN` error response?

Current error format:
```json
{
  "error": "INVALID_TOKEN",
  "message": "fetch failed"
}
```

Requested format (for debugging):
```json
{
  "error": "INVALID_TOKEN",
  "message": "JWT signature verification failed",
  "details": {
    "reason": "signature_invalid | expired | missing_claim | invalid_issuer",
    "missing_claims": ["aud"],
    "received_iss": "https://xxx.supabase.co/auth/v1",
    "expected_iss": "https://yyy.supabase.co/auth/v1"
  }
}
```

### 6. Middleware Order
**Q:** In your `requireAuth` middleware, what's the order of auth checks?

You mentioned:
> Backend's `requireAuth` middleware checks API key headers first, then falls back to JWT

Desktop has implemented a workaround that:
1. Tries JWT first
2. If receives `403 INVALID_TOKEN`, retries with API key

But ideally, JWT should just work. Can you confirm:
- Is the JWT validation code actually running?
- Are there logs on your side showing JWT validation attempts?
- Is there a configuration flag that needs to be enabled for JWT support?

### 7. Test JWT
**Q:** Can you provide a test endpoint or curl command that accepts a JWT?

Example:
```bash
curl -H "Authorization: Bearer <our-jwt>" \
     https://api.deepsoilai.com/v1/me/profile
```

This would help us verify:
- The JWT format is correct
- The signature is valid
- You're accepting JWTs from our Supabase instance

---

## What Desktop Is Sending

**Request:**
```http
GET /api/v1/sync/delta?since=1970-01-01T00:00:00.000Z&limit=100 HTTP/1.1
Host: api.deepsoilai.com
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCIsImtpZCI6Ii4uLiJ9.eyJhdWQiOiJhdXRoZW50aWNhdGVkI...
Content-Type: application/json
```

**JWT Payload (decoded, sensitive values redacted):**
```json
{
  "aud": "authenticated",
  "exp": 1708306123,
  "iat": 1708302523,
  "iss": "https://<project-id>.supabase.co/auth/v1",
  "sub": "<user-uuid>",
  "email": "user@example.com",
  "phone": "",
  "app_metadata": {
    "provider": "email",
    "providers": ["email"]
  },
  "user_metadata": {},
  "role": "authenticated",
  "aal": "aal1",
  "amr": [
    {
      "method": "password",
      "timestamp": 1708302523
    }
  ],
  "session_id": "<session-uuid>"
}
```

**Response:**
```json
{
  "error": "INVALID_TOKEN",
  "message": "fetch failed"
}
```

---

## Temporary Workaround

Desktop now implements JWT→API-key fallback:
1. Sends JWT first
2. If receives `403 INVALID_TOKEN`, transparently retries with API key
3. Sync continues working, but we're not using JWT auth as intended

**This workaround should be removed once JWT validation is fixed on the cloud side.**

---

## Action Items for Cloud Team

### P0 — Critical (Blocks All Sync)
- [ ] **Fix database schema:** Create `public.soil_samples` table or update query to use correct table name
- [ ] **Provide database schema:** Share full DDL for sync-related tables (`samples`, `soil_samples`, etc.)
- [ ] **Run migrations:** Ensure all production database migrations are up to date

### P1 — High (JWT Auth Not Working)
- [ ] Verify Supabase JWT secret/public key is correctly configured
- [ ] Check JWKS endpoint is accessible: `https://<project-id>.supabase.co/.well-known/jwks.json`
- [ ] Add detailed error messages to `INVALID_TOKEN` responses (show validation failure reason)
- [ ] Confirm JWT validation middleware is enabled for `/sync/*` routes
- [ ] Provide test curl command or endpoint for JWT validation testing
- [ ] Review logs for JWT validation attempts during Desktop login/sync

---

## Current Status Summary

**What's Working:**
- ✅ Desktop login via Supabase
- ✅ JWT generation and transmission
- ✅ API key authentication (fallback)

**What's Broken:**
- ❌ JWT validation (403 INVALID_TOKEN)
- ❌ Database schema (500 missing table)
- ❌ Sync cannot proceed even with valid API key auth

**Immediate Blocker:** Database schema issue must be fixed before any sync can work

---

## Contact

For questions or to provide updates, contact Desktop team or add notes directly to this document.

**Expected Timeline:** 
- Database schema fix: **TODAY** (P0 — completely blocks sync)
- JWT validation fix: This week (P1 — blocks proper auth flow)
