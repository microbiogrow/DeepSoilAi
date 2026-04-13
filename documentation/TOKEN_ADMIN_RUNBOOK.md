# Token Admin Runbook
## Granting Tokens to Beta Testers, Partners & Staff

**Where to run these:** Supabase Dashboard → SQL Editor → New Query

---

## Schema Reference

```sql
-- tokens table columns
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'tokens' ORDER BY ordinal_position;
```

Key columns:
| Column | Purpose |
|--------|---------|
| `user_id` | UUID — matches `auth.users.id` and `profiles.id` |
| `banked_tokens` | Purchased/granted tokens. **This is what the system spends.** |
| `monthly_allowance` | Legacy — not counted toward spendable balance |
| `remaining_monthly` | Legacy — not counted toward spendable balance |
| `auto_recharge_enabled` | Whether Stripe auto-recharge is on |
| `auto_recharge_threshold` | Recharge trigger balance |

> ⚠️ `monthly_allowance` / `remaining_monthly` exist in the schema but are **disabled in code**.
> Always grant via `banked_tokens`.

---

## Look Up a User's UUID by Email

```sql
SELECT id, email, created_at
FROM auth.users
WHERE email = 'user@example.com';
```

---

## Check a User's Current Token Balance

```sql
SELECT
  t.user_id,
  u.email,
  p.plan_id,
  t.banked_tokens,
  t.auto_recharge_enabled,
  t.created_at
FROM tokens t
JOIN auth.users u ON u.id = t.user_id
JOIN profiles p ON p.id = t.user_id
WHERE u.email = 'user@example.com';
```

---

## Grant Tokens to a User

### Standard beta tester grant (1,000 tokens)
```sql
INSERT INTO tokens (user_id, banked_tokens)
VALUES ('<USER_UUID>', 1000)
ON CONFLICT (user_id) DO UPDATE
  SET banked_tokens = tokens.banked_tokens + 1000,
      updated_at = now();
```

### Partner grant (10,000 tokens)
```sql
INSERT INTO tokens (user_id, banked_tokens)
VALUES ('<USER_UUID>', 10000)
ON CONFLICT (user_id) DO UPDATE
  SET banked_tokens = tokens.banked_tokens + 10000,
      updated_at = now();
```

### Set a specific balance (override, don't add)
```sql
UPDATE tokens
SET banked_tokens = 5000, updated_at = now()
WHERE user_id = '<USER_UUID>';
```

> ✅ The `ON CONFLICT ... DO UPDATE` pattern safely handles both new users (INSERT) and
> existing users (UPDATE adds to their existing balance). Always prefer this over plain INSERT.

---

## Grant Tokens to Multiple Users at Once

```sql
-- Beta tester bulk grant — add emails to the VALUES list
WITH beta_users AS (
  SELECT id FROM auth.users
  WHERE email IN (
    'tester1@example.com',
    'tester2@example.com',
    'partner@company.com'
  )
)
INSERT INTO tokens (user_id, banked_tokens)
SELECT id, 2000 FROM beta_users
ON CONFLICT (user_id) DO UPDATE
  SET banked_tokens = tokens.banked_tokens + 2000,
      updated_at = now();
```

---

## Check All Beta Tester Balances at Once

```sql
SELECT
  u.email,
  p.plan_id,
  t.banked_tokens,
  t.updated_at
FROM tokens t
JOIN auth.users u ON u.id = t.user_id
JOIN profiles p ON p.id = t.user_id
WHERE u.email IN (
  'tester1@example.com',
  'tester2@example.com'
)
ORDER BY u.email;
```

---

## Upgrade a User's Plan

```sql
UPDATE profiles
SET plan_id = 'beginner', updated_at = now()
WHERE id = '<USER_UUID>';
```

Valid plan IDs: `free` | `beginner` | `gropro` | `enterprise`

---

## Admin User (bypasses all token and plan checks)

```sql
-- Grant admin role (bypasses Authz middleware entirely)
UPDATE profiles
SET user_role = 'admin', updated_at = now()
WHERE id = '<USER_UUID>';

-- Revoke admin
UPDATE profiles
SET user_role = 'user', updated_at = now()
WHERE id = '<USER_UUID>';
```

---

## Token Cost Reference

| Model | Tokens per request |
|-------|--------------------|
| GPT-4o Mini (default) | 1 |
| Claude 3.5 Haiku | 1 |
| o3-mini | 3 |
| GPT-4o | 6 |
| Claude 3.5 Sonnet | 8 |
| Claude 3.7 Sonnet | 10 |
| GPT-5.1 | 18 |
| Claude Opus 4.5 | 45 |

> Default free starting grant controlled by `XYLO_FREE_STARTING_TOKENS` env var (default: 1000).

---

## Process for Onboarding a Beta Tester

1. Ask them to sign up at https://www.deepsoil.ai
2. Get their email, look up UUID:
   ```sql
   SELECT id FROM auth.users WHERE email = 'their@email.com';
   ```
3. Grant tokens + set plan:
   ```sql
   -- Tokens
   INSERT INTO tokens (user_id, banked_tokens)
   VALUES ('<UUID>', 2000)
   ON CONFLICT (user_id) DO UPDATE
     SET banked_tokens = tokens.banked_tokens + 2000, updated_at = now();

   -- Plan (optional — skip for free-tier beta)
   UPDATE profiles SET plan_id = 'beginner', updated_at = now()
   WHERE id = '<UUID>';
   ```
4. Tell them they're good to go. No app restart needed — balance is live immediately.
