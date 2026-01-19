# Environment Variables Reference

**Last Updated:** January 19, 2026  
**Audience:** DevOps, Backend Engineers

---

## Overview

This document provides a comprehensive reference for all environment variables used across the DeepSoil platform, organized by service and feature.

---

## Backend Environment Variables

### Core Services

#### Supabase Configuration
```bash
# Required: Supabase project connection
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_JWT_SECRET=your-jwt-secret-from-supabase-settings
```

**Usage:** Authentication, database access, storage  
**Critical:** Yes  
**Rotation:** Every 90 days (keys), annually (JWT secret)

---

#### Database Connection
```bash
# Required for direct PostgreSQL access (if needed)
DATABASE_URL=postgresql://postgres:password@db:5432/postgres
```

**Usage:** Direct database queries, migrations  
**Critical:** Moderate (Supabase client preferred)  
**Note:** Only needed for scripts/migrations that bypass Supabase client

---

### AI/LLM Providers

#### Anthropic (Primary)
```bash
# Required: Anthropic API for Claude models
ANTHROPIC_API_KEY=sk-ant-api03-...
```

**Usage:** Primary LLM provider for Xylo chat  
**Models:** claude-3-5-haiku-20241022, claude-3-5-sonnet  
**Critical:** Yes  
**Fallback:** OpenAI (if `XYLO_ENABLE_PROVIDER_FALLBACK=true`)

---

#### OpenAI
```bash
# Required for embeddings and fallback
OPENAI_API_KEY=sk-proj-...
```

**Usage:**
- Embeddings for RAG (`text-embedding-ada-002`)
- Fallback LLM provider when Anthropic fails

**Models:** gpt-4o (images), gpt-4o-mini (text)  
**Critical:** Yes  
**Note:** Single key used for both embeddings and chat (see "Future: Separate Keys" below)

---

#### Google AI (Optional)
```bash
# Optional: For future Gemini integration
GOOGLE_API_KEY=AIzaSy...
```

**Usage:** Planned Gemini provider support  
**Critical:** No  
**Status:** Not yet implemented

---

### Xylo Feature Flags

#### Free Token Allowance
```bash
# Default free tokens for new users
XYLO_FREE_STARTING_TOKENS=1000
```

**Default:** 1000  
**Behavior:** Auto-created when new user makes first Xylo request  
**Adjustment:** Increase for beta/promotional periods, decrease for cost control

---

#### Provider Fallback
```bash
# Enable OpenAI fallback when Anthropic fails
XYLO_ENABLE_PROVIDER_FALLBACK=true
```

**Default:** false  
**Recommended:** true (production)  
**Behavior:** On Anthropic failure, automatically retry with OpenAI

---

### Stripe Payment Processing

```bash
# Required for token purchases and subscriptions
STRIPE_SECRET_KEY=sk_test_... # or sk_live_... for production
STRIPE_WEBHOOK_SECRET=whsec_...
```

**Usage:** Payment processing, webhook verification  
**Critical:** Yes  
**Environment-Specific:** Use test keys in dev/staging, live keys in production

---

### Security & Encryption

```bash
# Govee device encryption (if applicable)
GOVEE_ENCRYPTION_KEY=64e31d4460e17caa041c6c6ec6a57474dfdeb082027ea90a4d321b22793f5f8f
```

**Usage:** Hardware device integration  
**Critical:** Moderate  
**Rotation:** Every 180 days

---

### Server Configuration

```bash
# Optional: Override default port
PORT=8000
```

**Default:** 8000  
**Usage:** Backend HTTP server port  
**Note:** In production Docker, only exposed within shared network

---

## Frontend Environment Variables

### Production (`docker-compose.prod.yml`)

```bash
# Required: Next.js environment
NODE_ENV=production
NEXT_TELEMETRY_DISABLED=1

# Required: Site URL
NEXT_PUBLIC_SITE_URL=https://www.deepsoil.ai

# Required: Backend connectivity
INTERNAL_BACKEND_API_URL=http://backend-prod:8000
XYLO_API_URL=http://backend-prod:8000

# Server port (internal)
PORT=3000
```

**Notes:**
- `INTERNAL_BACKEND_API_URL`: Used by middleware for all `/api/*` proxying
- `XYLO_API_URL`: Specific to Xylo routes, may be removed if unified with above
- Both should point to Docker internal network address

---

## CI/CD Environment Variables (GitHub Secrets)

### Backend Smoke Tests

```bash
# Optional: For authenticated endpoint testing
SUPABASE_URL=https://...
SUPABASE_ANON_KEY=eyJ...
SMOKE_TEST_REFRESH_TOKEN=... # Optional, will skip if missing
```

**Usage:** Backend CI smoke validation workflow  
**Note:** Workflow continues without authenticated tests if missing

---

## Environment-Specific Configurations

### Local Development

```bash
# Backend .env (local)
SUPABASE_URL=http://localhost:54321 # or remote dev project
DATABASE_URL=postgresql://postgres:postgres@db:5432/postgres
ANTHROPIC_API_KEY=sk-ant-api03-... # Dev key with quota
OPENAI_API_KEY=sk-proj-... # Dev key with quota
XYLO_FREE_STARTING_TOKENS=10000 # Higher for testing
XYLO_ENABLE_PROVIDER_FALLBACK=true
```

---

### Staging

Same as production, but:
- Use Supabase staging project
- Use separate Stripe test keys
- Consider higher `XYLO_FREE_STARTING_TOKENS` for QA

---

### Production

- Use production Supabase project
- Use Stripe live keys
- Set `XYLO_FREE_STARTING_TOKENS=1000` (or desired value)
- Enable `XYLO_ENABLE_PROVIDER_FALLBACK=true`
- Rotate all keys on regular schedule

---

## Security Best Practices

### Key Management

1. **Never commit `.env` files to git**
   - Use `.env.example` with placeholder values
   - Add `.env` to `.gitignore`

2. **Use separate keys per environment**
   - Dev/staging/production should have distinct API keys
   - Easier to track usage and rotate compromised keys

3. **Rotate regularly**
   - LLM API keys: Every 90 days
   - Supabase keys: Every 90 days
   - Stripe keys: Annually or on suspected compromise
   - JWT secrets: Annually

4. **Restrict key permissions**
   - Use read-only keys where possible
   - Stripe: Use restricted API keys for specific operations
   - Supabase: Use service role key only where necessary

---

## Troubleshooting

### Missing Environment Variables

**Symptom:** Service fails to start, logs show "undefined" for config values

**Solution:**
1. Check `.env` file exists in correct location
2. Verify `env_file` in `docker-compose.yml` points to correct path
3. Restart containers after `.env` changes:
   ```bash
   docker compose down
   docker compose up -d
   ```

---

### Invalid API Keys

**Symptom:** 401/403 errors when calling external services

**Solution:**
1. Verify key format (starts with expected prefix: `sk-ant-`, `sk-proj-`, etc.)
2. Check key is active in provider dashboard
3. Verify quota/billing is active
4. Test key directly:
   ```bash
   curl https://api.anthropic.com/v1/messages \
     -H "x-api-key: $ANTHROPIC_API_KEY" \
     -H "anthropic-version: 2023-06-01" \
     -H "content-type: application/json" \
     -d '{"model":"claude-3-5-haiku-20241022","max_tokens":10,"messages":[{"role":"user","content":"test"}]}'
   ```

---

### Fallback Not Working

**Symptom:** Xylo fails with Anthropic error, doesn't retry OpenAI

**Check:**
```bash
# 1. Verify env var is set
docker inspect deepsoil_backend_prod | jq '.[0].Config.Env' | grep FALLBACK

# 2. Check backend code is latest
docker logs deepsoil_backend_prod | grep "Anthropic provider failed; attempting OpenAI fallback"

# 3. Rebuild if needed
cd deepsoilbackendv4
npm run build
docker compose down
docker compose up -d
```

---

## Future Improvements

### Planned: Separate Embedding Key

**Motivation:** Prevent RAG embedding quota from affecting chat fallback

**Implementation:**
```bash
# Add new variable
OPENAI_EMBEDDINGS_API_KEY=sk-proj-embeddings-only-key...

# Update ragService.ts
const embedClient = new OpenAI({ apiKey: process.env.OPENAI_EMBEDDINGS_API_KEY || process.env.OPENAI_API_KEY });
```

---

### Planned: Per-Environment Defaults

**Motivation:** Reduce `.env` duplication across environments

**Implementation:**
```typescript
// config/defaults.ts
export const getConfig = () => {
  const env = process.env.NODE_ENV || 'development';
  const defaults = {
    development: { XYLO_FREE_STARTING_TOKENS: 10000, ... },
    staging: { XYLO_FREE_STARTING_TOKENS: 5000, ... },
    production: { XYLO_FREE_STARTING_TOKENS: 1000, ... },
  };
  return { ...defaults[env], ...process.env };
};
```

---

## Quick Reference Table

| Variable | Service | Critical | Default | Notes |
|----------|---------|----------|---------|-------|
| `SUPABASE_URL` | Backend | ✅ Yes | - | Supabase project URL |
| `SUPABASE_ANON_KEY` | Backend | ✅ Yes | - | Public API key |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | ✅ Yes | - | Admin API key |
| `ANTHROPIC_API_KEY` | Backend | ✅ Yes | - | Claude models |
| `OPENAI_API_KEY` | Backend | ✅ Yes | - | Embeddings + fallback |
| `XYLO_FREE_STARTING_TOKENS` | Backend | ⚠️ Recommended | 1000 | Free tier tokens |
| `XYLO_ENABLE_PROVIDER_FALLBACK` | Backend | ⚠️ Recommended | false | OpenAI fallback |
| `STRIPE_SECRET_KEY` | Backend | ✅ Yes | - | Payment processing |
| `INTERNAL_BACKEND_API_URL` | Frontend | ✅ Yes | - | Docker network URL |
| `XYLO_API_URL` | Frontend | ✅ Yes | - | Xylo-specific URL |
| `PORT` | Both | ❌ Optional | 8000 (BE), 3000 (FE) | HTTP port |

---

## Contact

**Maintained by:** Engineering Team  
**Last Review:** January 19, 2026  
**Next Review:** April 2026
