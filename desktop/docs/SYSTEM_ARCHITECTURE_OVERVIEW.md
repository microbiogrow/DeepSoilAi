# System Architecture Overview

This document captures the big picture of the DeepSoilAI Desktop and Cloud, clarifies terminology, and outlines near‑term steps while keeping future options open.

## Definitions

- **Desktop Renderer (UI):** React/Vite app running inside Electron. Users interact here.
- **Desktop Backend (Main Process):** Electron `src/main/index.ts`. Handles IPC, filesystem, camera, local DB, and proxies API calls. Runs on the user’s machine.
- **Cloud Backend (DeepSoilAI API):** The hosted web service at `https://api.deepsoil.ai/api/v1`. Receives sync writes and serves data to clients. Runs in our cloud.
- **Supabase (Identity):** Service used for user authentication (JWT tokens) and account management. In the current setup, it is not the primary data store.

## Current Data Flow

1. **Local Capture & Metadata**
   - Media (images/videos) are captured and saved locally.
   - Metadata (samples, slides, frames) is stored in a local SQLite DB.
   - Changes are queued in an **outbox**.

2. **Cloud Sync**
   - The Desktop Main Process posts outbox changes to the **Cloud Backend** endpoint `/sync/changes`.
   - Auth uses either:
     - `Authorization: ApiKey <key>` and `X-API-Key: <key>` (preferred), or
     - `Authorization: Bearer <supabase_jwt>`.
   - Monitoring shows attempts, successes, conflicts, errors, and server events.

3. **Cloud Persistence**
   - The Cloud Backend persists data in its own database. Today, this database is described as the backend DB (not directly visible in the Supabase dashboard unless we choose Supabase Postgres as the backend DB).
   - Media uploads (planned) will use **signed URLs** issued by the Cloud Backend and stored in object storage (e.g., Supabase Storage or S3/R2).

## Supabase’s Role (Today)

- Supabase is used for authentication (sign-in, `getUser()`), not as the main data store for samples/media.
- This design keeps server control over validation, quotas, auditing, and future AI pipelines.

## Why Not Write Directly to Supabase From Desktop?

- Direct client writes tie business logic to the desktop and reduce server‑side control.
- Server‑mediated writes let us:
  - Validate and normalize data
  - Enforce per‑tenant limits and policies
  - Trigger AI automation and workflows
  - Version schemas and evolve contracts centrally

## Flexible Storage Choices

- **Today:** Cloud Backend DB (Postgres or similar) + Object storage via signed URLs (to be added).
- **Future:** Point Cloud Backend to **Supabase Postgres** and/or **Supabase Storage** while keeping the Desktop → Backend API pattern intact. This gives dashboards and SQL access without exposing raw tables to clients.

## Near‑Term Steps (Current Approach)

1. **Per‑User Partitioning**
   - Add `user_id` across local DB entities and outbox, and include it in sync payloads.
   - Enforce tenant isolation in Cloud Backend reads/writes.

2. **Cloud Data Panel**
   - Add a read‑only list in Monitoring that fetches recent samples/slides from the Cloud Backend for quick operator verification.

3. **Media Uploads (Signed URLs)**
   - Implement a flow where the Cloud Backend issues short‑lived upload URLs; the Desktop uploads directly; Backend records metadata.

4. **Settings Enhancements**
   - Account switcher; API key management (stored securely in macOS Keychain).

## Future Roadmap (Staying Unlocked)

- **Web Portal:** Cloud UI for users to browse data, run automations, and manage integrations.
- **Event Pipelines:** Queue jobs upon cloud writes (AI detection/enhancement/alignment). Scale workers independently.
- **Storage Abstraction:** A thin layer so we can swap between Supabase Storage and S3/R2 without changing Desktop.
- **Hybrid Supabase:** Use Supabase Postgres/Storage behind the Cloud Backend to gain Supabase tooling while retaining server control.

## Glossary: “Backend”

- **Desktop Backend:** Electron Main Process on the user’s machine.
- **Cloud Backend:** Hosted DeepSoilAI API service that owns canonical cloud data and business logic.
- **Backend Database:** The database the Cloud Backend writes to (today, not the Desktop’s SQLite and not necessarily Supabase tables unless we choose that deployment).

## References

- Desktop Main Process: `src/main/index.ts`
- Monitoring Page: `src/renderer/pages/Monitoring.tsx`
- Settings Page: `src/renderer/pages/Settings.tsx`
- Auth Contract: `docs/CLOUD_AUTH_ALIGNMENT.md`
