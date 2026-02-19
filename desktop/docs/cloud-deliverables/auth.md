# Auth Details

- JWT issuer: Supabase project (`https://<PROJECT>.supabase.co/`)
- Audience: default Supabase anon audience unless customized
- JWKs URL: `https://<PROJECT>.supabase.co/auth/v1/jwks`
- Required claims: `sub` (user id), `exp`, `iat`; optional `email`
- Sample JWT (redacted):
```
HEADER: { "alg": "RS256", "typ": "JWT" }
PAYLOAD: {
  "sub": "user-123",
  "email": "user@example.com",
  "aud": "authenticated",
  "iat": 1738700000,
  "exp": 1739300000,
  "iss": "https://<PROJECT>.supabase.co/"
}
SIGNATURE: [redacted]
```
- Verification: fetch JWKs, validate signature, check `iss`/`aud`, ensure not expired.
