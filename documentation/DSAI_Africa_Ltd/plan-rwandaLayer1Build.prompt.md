# Rwanda Layer 1 — PII Container Build Plan
### Internal Engineering Plan | Micro Bio Grow LLC | April 2026
### Supersedes: internal-rwandaDataArchitecture.md (see supersession notice)
### NOT FOR EXTERNAL DISTRIBUTION

---

## 1. Purpose & Supersession

This document is the authoritative engineering plan for building and deploying the Rwanda Layer 1 PII container stack. It supersedes `internal-rwandaDataArchitecture.md`, which contains two stale architectural decisions:

1. **Supabase `af-south-1`** (AWS Cape Town, South Africa) was listed as a Layer 1 hosting option — this does NOT satisfy Rwanda Law No. 058/2021, which requires in-country or explicitly approved cross-border transfer. Layer 1 must be hosted on a server physically located in Rwanda.
2. **Aqua-Matrix as DB custodian** — the earlier doc suggested Aqua-Matrix holds direct Layer 1 database credentials. The correct model is that Aqua-Matrix calls the Layer 1 API like any other authorized service. No partner holds DB credentials.

This plan covers:
- **Task A:** Build Layer 1 as a portable two-container Docker stack (separate from US backend)
- **Task B:** Homelab validation before Rwanda production deployment

Corresponds to Part X Actions #9, #10, #11 in `deal-mbgFinancialModel.md`.

---

## 2. Architecture Overview

### Revised Two-Layer Architecture

```
[US Backend — AWS ECS]
        │
        │  HTTPS only
        │  Authorization: Bearer {LAYER1_API_KEY}
        ▼
[Layer 1 API — Rwanda, containerized]     ← PII gateway
        │
        │  Internal network only (Docker bridge, no host exposure)
        ▼
[Layer 1 Postgres — Rwanda, containerized] ← PII never leaves this container
```

**What the US backend holds:**
- `LAYER1_API_URL` = `https://layer1.deepsoil.ai`
- `LAYER1_API_KEY` = static bearer token (rotatable)
- `LAYER1_ENABLED` = feature flag (false for non-Rwanda deployments)

**What the US backend does NOT hold:**
- No Rwanda Postgres connection string
- No direct DB credentials
- No PII at any point

**What Aqua-Matrix holds:**
- Credentials to call the Layer 1 API (same bearer token mechanism, separate key)
- No direct DB access — Aqua-Matrix is a Data Processor, not a DB custodian

**GPS in both layers:**
- Layer 1: GPS stored as source record alongside farmer PII
- Layer 2 (US Supabase): GPS stored as purpose-limited scientific data per DPA — essential for the living soil biology map product; re-identifiability risk documented and mitigated via purpose limitation clause

---

## 3. Phase 1 — Layer 1 Schema

### Table: `farmers`

| Column | Type | Notes |
|---|---|---|
| `farmer_uuid` | UUID PRIMARY KEY | Generated in Layer 1 — v4 random, never derived from PII |
| `full_name` | TEXT | Legal name |
| `national_id` | TEXT UNIQUE | Rwanda national ID — idempotency key |
| `email` | TEXT | Account credential |
| `phone` | TEXT | Contact number |
| `created_at` | TIMESTAMPTZ | Auto-set on insert |
| `deleted_at` | TIMESTAMPTZ NULL | Soft delete — set on erasure request |

**Soft delete:** On erasure request, `deleted_at` is set and `full_name`, `national_id`, `email`, `phone` are nulled. `farmer_uuid` is retained as an orphaned anchor in Layer 2 — Layer 2 data integrity is preserved (orphaned UUID is acceptable; broken UUID foreign key is not).

**Idempotency:** Enrollment on duplicate `national_id` returns the existing `farmer_uuid` — no duplicate records created. Field agents submitting the same farmer twice is expected behavior.

### Table: `farm_locations`

| Column | Type | Notes |
|---|---|---|
| `location_uuid` | UUID PRIMARY KEY | |
| `farmer_uuid` | UUID FK → farmers | |
| `gps_lat` | DOUBLE PRECISION | Exact GPS — scientifically required for soil biology mapping |
| `gps_lng` | DOUBLE PRECISION | |
| `gps_accuracy_m` | REAL | Accuracy in metres |
| `district` | TEXT | |
| `sector` | TEXT | |
| `cell` | TEXT | |
| `village` | TEXT | |
| `created_at` | TIMESTAMPTZ | |

### Table: `enrollments`

| Column | Type | Notes |
|---|---|---|
| `enrollment_uuid` | UUID PRIMARY KEY | |
| `farmer_uuid` | UUID FK → farmers | |
| `program_id` | TEXT | RAB contract identifier |
| `enrolled_by_agent` | TEXT | Aqua-Matrix agent identifier |
| `status` | TEXT | active / suspended / exited |
| `enrolled_at` | TIMESTAMPTZ | |

### Indexes

```sql
CREATE UNIQUE INDEX idx_farmers_national_id ON farmers (national_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_farm_locations_farmer_uuid ON farm_locations (farmer_uuid);
CREATE INDEX idx_enrollments_farmer_uuid ON enrollments (farmer_uuid);
CREATE INDEX idx_enrollments_program_id ON enrollments (program_id);
```

---

## 4. Phase 2 — Layer 1 API Gateway Build

**Runtime:** Node.js/Express (matches existing DSAI_backend stack)
**Auth:** Static bearer token via `Authorization: Bearer {token}` header
**Port:** 3100 (internal; Caddy proxies to 443 in production)

### Endpoints

| Method | Path | Purpose | Returns |
|---|---|---|---|
| `POST` | `/v1/enroll` | Create farmer + location + enrollment (idempotent on national_id) | `{farmer_uuid, location_uuid, status, idempotent}` |
| `DELETE` | `/v1/farmer/:farmer_uuid` | Soft-delete, null PII (right-to-erasure — Law No. 058/2021 Art. 30) | `{status: "erased"}` |
| `POST` | `/v1/location` | Add additional farm location to existing farmer | `{location_uuid}` |
| `GET` | `/health` | Liveness check | `{status: "ok", timestamp}` |

### POST /v1/enroll — Request Body

```json
{
  "full_name": "Jean Baptiste Nzeyimana",
  "national_id": "1198570123456789",
  "email": "jb@example.com",
  "phone": "+250788000000",
  "location": {
    "gps_lat": -1.9441,
    "gps_lng": 30.0619,
    "gps_accuracy_m": 4.2,
    "district": "Gasabo",
    "sector": "Kimironko",
    "cell": "Bibare",
    "village": "Kibagabaga"
  },
  "program_id": "RAB-2026-PROVINCE-EAST",
  "enrolled_by_agent": "aqua-matrix-agent-01"
}
```

### POST /v1/enroll — Response

```json
{
  "farmer_uuid": "f3a1c7b2-...",
  "location_uuid": "a9d2e4f1-...",
  "status": "enrolled",
  "idempotent": false
}
```

If `national_id` already exists (and is not soft-deleted), returns existing UUIDs with `"idempotent": true`. No second DB row is created.

### Non-functional requirements

- All endpoints respond in <500ms under homelab conditions
- Request logging to file (not to stdout only) — RICA audit trail requires persistent logs
- Rate limiting: 100 req/s per API key (prevents runaway field device loops)
- All errors return structured JSON: `{error: string, code: string}`

---

## 5. Phase 3 — US Backend Changes

### Environment variables to add

```env
LAYER1_ENABLED=false           # Set true only for Rwanda deployment environment
LAYER1_API_URL=https://layer1.deepsoil.ai
LAYER1_API_KEY=                # Rotatable static bearer token — never commit to repo
```

### Feature flag pattern

```typescript
// src/services/layer1Service.ts (new file)
if (process.env.LAYER1_ENABLED !== 'true') {
  throw new Error('Layer 1 is not enabled in this environment');
}

const response = await fetch(`${process.env.LAYER1_API_URL}/v1/enroll`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.LAYER1_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify(farmerData),
  signal: AbortSignal.timeout(10_000), // 10s timeout — accounts for Rwanda latency
});
```

Zero impact on existing US and non-Rwanda deployments while `LAYER1_ENABLED=false`.

### Existing routes to update (Rwanda-aware paths only)

- `src/routes/authRoutes.ts` — Aqua-Matrix agent login is via existing Supabase auth (agents log in; farmers do not)
- New: Rwanda enrollment trigger — after agent auth, call Layer 1 API for each farmer enrolled
- `src/routes/soilSamples.ts` — verify `farmer_uuid` present before accepting Rwanda sample submission; do not write PII to Layer 2 Supabase

### UUID handoff pattern (pseudonymization)

```
[Layer 1 API response]  → farmer_uuid, location_uuid
         ↓
[US backend receives]   → writes only farmer_uuid to Layer 2 Supabase (no PII fields)
         ↓
[Layer 2 Supabase]      → soil_samples table: { farmer_uuid, sample_data, gps_lat, gps_lng, ... }
                           No name, national_id, phone, email stored here
```

---

## 6. Phase 4 — Homelab Validation

### docker-compose.layer1.yml

```yaml
version: '3.8'
services:
  layer1-postgres:
    image: postgres:16
    environment:
      POSTGRES_DB: layer1
      POSTGRES_USER: layer1user
      POSTGRES_PASSWORD: ${LAYER1_DB_PASSWORD}
    volumes:
      - layer1-data:/var/lib/postgresql/data
      - ./layer1-api/db/init.sql:/docker-entrypoint-initdb.d/init.sql
    networks:
      - layer1-internal
    # NOT exposed on host — internal only

  layer1-api:
    build: ./layer1-api
    environment:
      DATABASE_URL: postgresql://layer1user:${LAYER1_DB_PASSWORD}@layer1-postgres:5432/layer1
      API_KEY: ${LAYER1_API_KEY}
      PORT: 3100
    ports:
      - "3100:3100"  # homelab only — production uses Caddy reverse proxy on 443
    networks:
      - layer1-internal
      - layer1-external
    depends_on:
      layer1-postgres:
        condition: service_healthy

networks:
  layer1-internal:
    internal: true   # postgres NOT reachable from host — only from layer1-api
  layer1-external: {}

volumes:
  layer1-data:
```

### .env.layer1.example

```env
# Layer 1 container stack — copy to .env.layer1 and fill values
LAYER1_DB_PASSWORD=changeme
LAYER1_API_KEY=changeme
```

### Test Matrix

| # | Test | Method | Pass criteria |
|---|---|---|---|
| 1 | Happy path enrollment | POST /v1/enroll | Returns 200, farmer_uuid and location_uuid present, row in DB |
| 2 | Idempotent enrollment | POST /v1/enroll × 2, same national_id | Second call returns same UUIDs, `idempotent: true`, one DB row |
| 3 | Right-to-erasure | POST /v1/enroll then DELETE /v1/farmer/:uuid | DB row has deleted_at set, PII fields null, UUID retained |
| 4 | UUID in Layer 2 only | POST /v1/enroll → write to mock Layer 2 | Layer 2 has farmer_uuid + soil data, no PII fields present |
| 5 | US backend retry | Kill layer1-api, attempt enroll | US backend returns clear error, does not write partial data to Layer 2 |
| 6 | Latency simulation | tc netem delay 150ms on layer1-api interface | US backend completes enrollment in <10s, no silent timeout |
| 7 | Load test | 1,000 concurrent POST /v1/enroll | No DB errors, p99 <500ms, connection pool holds |
| 8 | Auth rejection | POST /v1/enroll with wrong API key | Returns 401, no DB write |

### Latency simulation commands

```bash
# Add 150ms simulated latency to layer1-api network interface
tc qdisc add dev eth0 root netem delay 150ms

# Run enrollment test
curl -X POST http://localhost:3100/v1/enroll \
  -H "Authorization: Bearer $LAYER1_API_KEY" \
  -H "Content-Type: application/json" \
  -d @test-farmer.json

# Remove latency when done
tc qdisc del dev eth0 root
```

---

## 7. Phase 5 — Rwanda Production Deployment Runbook

### Server Specification (minimum)

| Spec | Minimum | Notes |
|---|---|---|
| vCPU | 2 | 4 preferred for production |
| RAM | 4 GB | 8 GB preferred at provincial scale |
| Storage | 50 GB SSD | Add 100 GB for DB backups |
| OS | Ubuntu 24.04 LTS | |
| Runtime | Docker + Docker Compose | |
| Outbound | HTTPS permitted | For Let's Encrypt cert renewal |

**Preferred providers (Rwanda in-country):**
- Liquid Telecom Rwanda — Tier III data centre, Kigali
- Kigali Data Centre (KDC) — RURA-licensed, opened 2024
- Rwanda Online — government-affiliated hosting

### DNS

- `layer1.deepsoil.ai` → Rwanda server IP (A record, managed in Cloudflare)
- Consider allowlisting US backend IP only — Layer 1 API should not be publicly accessible

### TLS

- **Caddy** reverse proxy — automatic Let's Encrypt cert renewal without manual cron jobs or nginx config complexity
- Caddy config proxies `layer1-api:3100` on port 443
- Cert stored on Rwanda server; renewal is fully automatic

### Deployment Steps

```bash
# 1. Clone repo to Rwanda server
git clone git@github.com:MicroBioGrow/DSAI_backend.git
cd DSAI_backend

# 2. Copy env file — fill LAYER1_DB_PASSWORD and LAYER1_API_KEY
cp .env.layer1.example .env.layer1

# 3. Start stack
docker compose -f docker-compose.layer1.yml --env-file .env.layer1 up -d

# 4. Verify health
curl https://layer1.deepsoil.ai/health
# Expected: {"status":"ok","timestamp":"..."}

# 5. Update US backend environment
# Set LAYER1_ENABLED=true, LAYER1_API_URL=https://layer1.deepsoil.ai
# Redeploy US backend (ECS task definition update)
```

No in-country code changes required. Configuration swap + `docker compose up` only.

### Monitoring

- Uptime check on `GET /health` every 60 seconds (Cloudflare Healthcheck or Resend-triggered alert)
- Alert to `james@deepsoil.ai` via Resend if `/health` returns non-200
- Log retention: 90 days minimum (RICA audit trail requirement)

---

## 8. RICA Documentation Outputs

The following extracts from this plan feed directly into the RICA technical dossier.

### 8.1 Data Flow Diagram (for dossier)

```
[Rwandan Farmer / Field Agent]
        │
        ▼
[DeepSoilAI Mobile / Web App — Aqua-Matrix agent device]
        │
        ├──── PII: name, national_id, phone, GPS ──▶ [Layer 1 API — Rwanda] ──▶ [Layer 1 Postgres — Rwanda]
        │                                                    │
        │                                                    │ returns farmer_uuid + location_uuid only
        │                                                    ▼
        └──── farmer_uuid + soil measurements ──────▶ [MBG US Backend — AWS ECS]
                                                             │
                                                             ▼
                                                    [Layer 2 Postgres — US Supabase]
                                                    (no PII: pseudonymized farmer_uuid only)
```

### 8.2 API Endpoint Table (for dossier)

| Endpoint | Purpose | Personal data touched | Location of processing |
|---|---|---|---|
| `POST /v1/enroll` | Register farmer and farm location | name, national_id, email, phone, GPS — written to Rwanda DB | Rwanda in-country only |
| `DELETE /v1/farmer/:uuid` | Erasure request (Art. 30 right to be forgotten) | Nulls all PII fields; UUID retained | Rwanda in-country only |
| `POST /v1/location` | Register additional farm location | GPS coordinates — written to Rwanda DB | Rwanda in-country only |
| `GET /health` | System monitoring | None | Rwanda in-country only |

### 8.3 Architecture Statement (for dossier)

*The following paragraph may be submitted to RICA as-is or lightly edited with legal review:*

"All personally identifiable information relating to Rwandan farmers enrolled in the DeepSoilAI program — including name, national ID, contact details, and GPS farm locations — is stored exclusively on a server physically located within the Republic of Rwanda. MBG's US-based systems receive only a pseudonymous identifier (`farmer_uuid`) generated by the Rwanda-hosted API, and anonymized scientific soil analysis data. No personally identifiable information is transmitted to or stored in MBG's US systems at any point. The Rwanda data store is hosted on dedicated server infrastructure located in [PROVIDER NAME, Kigali, Rwanda] and operated under Rwanda Law No. 058/2021. Access to the Layer 1 database is restricted to the Layer 1 API service running on the same server. No third party — including Aqua-Matrix Ltd (Data Processing Agent) and MBG LLC (US parent entity) — holds direct database credentials. All data subject access and erasure requests are processed through the Layer 1 API by MicroBioGrow Ubuzima Ltd as Data Controller."

### 8.4 Consent Language (for Aqua-Matrix field agent enrollment form)

*Plain-language statement for farmer consent:*

"Your name, national ID number, contact details, and farm location are stored securely on a server located in Rwanda. This information is used only to manage your enrollment in the [PROGRAMME NAME] programme and to ensure accurate agricultural records. Anonymised farm location data is used to build regional soil biology maps that help improve recommendations for all farmers in the programme. You have the right to access, correct, or request deletion of your personal information at any time by contacting MicroBioGrow Ubuzima Ltd."

---

## 9. Open Questions / Decisions Needed

| # | Question | Owner | Status |
|---|---|---|---|
| 1 | Rwanda server provider — Liquid Telecom Rwanda vs KDC vs Rwanda Online? | James | Open |
| 2 | VPN or IP allowlist for Layer 1 API? (Preferred: allowlist US backend IP only) | Backend team | Open |
| 3 | Separate API keys for US backend vs Aqua-Matrix, or shared? | James + Backend | Recommend: separate keys (easier revocation) |
| 4 | Log retention format — structured JSON to file vs. to a managed log sink? | Backend team | Open |
| 5 | Daily DB backup destination — S3 bucket in US or Rwanda-local only? | James + Rwanda legal | Open (cross-border backup may need DPA clause) |

---

*Internal engineering plan — Micro Bio Grow LLC — April 2026*
*Confidential. Not for distribution to partners, clients, or regulatory bodies in this form.*
*RICA dossier extracts (Section 8) may be submitted to RICA in edited form after legal review.*
