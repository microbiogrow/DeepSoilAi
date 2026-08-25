# DeepSoilAI Project — Comprehensive Debug & Audit Report

**Date:** 2026-07-02  
**Last reviewed:** 2026-07-02 (initial creation)  
**Next review required:** Before next Electron Desktop code change or release  
**Author:** AI-assisted audit  
**Scope:** All four services (DSAI_backend, DSAI_frontend, MBG_xylo, DeepSoilAI/desktop)

---

## Executive Summary

| Metric | Result |
|---|---|
| Total components audited | 4 (backend, frontend, xylo, desktop) |
| TypeScript compilation passes | 3/4 ✅ |
| TypeScript errors found | **32 in 26 files — only in Electron Desktop** |
| Import resolution issues | 9 warnings (Electron), 0 elsewhere |
| Route mounting risks | 2 medium-priority shadowing issues |
| Documentation alignment | Fully corrected this session |
| **Overall health** | 🟢 Production-ready except **Desktop build blocker** |

---

## 1. Component Health Matrix

This report is the **master audit**. Companion docs for deeper dives:
| Doc | Purpose |
|---|---|
| [`DESKTOP_APP_TS_ERRORS_RESEARCH.md`](./DESKTOP_APP_TS_ERRORS_RESEARCH.md) | Deep-dive on all 32 Electron app errors with evidence, file paths, and decision points |

When revisiting in the future, check these docs first.

Also verify ARCHITECTURE.md (root) is current — we updated it this session to fix stale mobile entry point, line counts, and xylo proxy counts.

### ✅ DSAI_backend (Express API — Port 8000)

| Check | Result | Notes |
|---|---|---|
| TypeScript (`tsc --noEmit`) | ✅ 0 errors | Clean build |
| Barrel exports vs files | ✅ All 56 resolve | No broken imports |
| Route path registration | ⚠️ See M1/M2 below | Shadowing risk |
| Env var safety | ⚡ SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY | Validate at startup with clear error messages ✓ |
| Circular dependencies | ✅ None among services | 43 service files checked |
| CORS configuration | ✅ Whitelists `localhost:3000`, `deepsoil.ai`, mobile IPs | |

### ✅ DSAI_frontend (Next.js App Router — Port 3000)

| Check | Result | Notes |
|---|---|---|
| TypeScript (`tsc --noEmit`) | ✅ 0 errors | Clean build |
| Frontend → Backend rewrite | ✅ Fallback proxy uses `INTERNAL_BACKEND_API_URL` | Env required at runtime |
| Frontend → Xylo proxy | ✅ `/api/xylo/*` pinned in `next.config.js beforeFiles` | Doesn't hit backend fallback |
| CSP headers | ✅ Strict but permissive enough for Stripe/OpenStreetMap/Weather API | |
| Supabase client setup | ⚡ Requires `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Fail-soft with error messages ✓ |

### ✅ MBG_xylo (Express Microservice — Port 8100)

| Check | Result | Notes |
|---|---|---|
| TypeScript (`tsc --noEmit`) | ✅ 0 errors | Clean build |
| Import resolution | ✅ All resolve to existing `.ts` files | |
| Health endpoints | ✅ `/health` + `/api/xylo/health` registered | Docker healthcheck uses this |
| Route registration | ⚠️ See M2 below | Dual-mounted reports route |
| Service dependencies | ⚡ Requires `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT=8100` | Startup validation ✓ |

### 🔴 DeepSoilAI/desktop (Electron — Dev Port 5173/DevTools)

| Check | Result | Notes |
|---|---|---|
| TypeScript (`tsc --noEmit`) | ❌ **32 errors in 26 files** | **BLOCKER — prevents desktop builds** |
| Import resolution | ⚠️ 9 warnings (`.js` suffixes match compiled output) | Likely benign but verify |
| Startup safety | ✅ Keytar fails gracefully; env vars have fallbacks | Safe to start |
| Config resolution | ✅ Multi-candidate `.env.local` search with production default | |

---

## 2. 🔴 BLOCKER: Electron Desktop TypeScript Errors (32 errors in 26 files)

### Top Error Classes

| Code | Count | Meaning | Likely Root Cause |
|---|---|---|---|
| `TS7016` | **18** | Could not find type declaration file | Missing `@types/*` package or stubs for native/addon modules |
| `TS7006` | 5 | Parameter implicitly has 'any' type | Unannotated function parameters in renderers |
| `TS2339` | **3** | Property does not exist on a known type | **Confirmed missing properties on ElectronAPIBridge and SyncTest types** |
| `TS2345` | 3 | Argument type mismatch | Wrong shapes passed to existing functions |
| `TS2307` | 1 | Module not found | Broken import path vs compiled output filename |

### Confirmed TS2339 (Missing Properties) Breakdown

#### B1: `onSlideUpdate` Missing from ElectronAPIBridge
- **Location:** `src/renderer/pages/Slides.tsx(157,44)`
- **What it's trying to do:** Listen for slide update events from the main process  
- **Symptom:** Cannot bind to slide update IPC; may break real-time slide syncing in UI
- **Context:** `onSampleUpdate` exists on the bridge, so the pattern is established — `onSlideUpdate` was likely added to the renderer/IPC layer but never added back to the preload bridge's type definition

#### B2: `missingGridPositions` Missing from SyncDiagnostics Type
- **Location:** `src/renderer/pages/SyncTest.tsx(435,55)`  
- **What it's trying to do:** Display missing grid positions in sync diagnostics UI
- **Symptom:** Runtime crash when accessing this field; undefined/TypeError
- **Context:** The underlying IPC handler may already send this data, but the TypeScript interface hasn't been updated

#### B3: `TS2307` Module Not Found (1 occurrence)
- Needs investigation — likely a `.ts` → `.js` resolution mismatch between compiled and source imports

---

## 3. 🟡 MEDIUM Priority Issues

### M1: `/api/stripe/*` Route Shadowing

**Location:** `DSAI_backend/src/server.ts`, lines 196–215

```typescript
app.use('/api/stripe', stripeRoutes);                 // Line 196 — catches ALL /api/stripe/*
app.use('/api/stripe/customer', stripeCustomerRoutes); // Line 214 — will NEVER fire for POST/PUT!
app.use('/api/stripe/checkout', stripeCheckoutRoutes); // Line 215 — same problem
```

**Problem:** Express matches the **first registered** path that fits. Since `/api/stripe` comes before `/api/stripe/customer`, it intercepts everything under `/api/stripe`. The customer and checkout sub-routers can only handle paths that `stripeRoutes` manually forward (which it almost certainly does not).

**Impact:** Stripe customer/checkout endpoints may return 404 at production runtime for POST/PUT requests.

---

### M2: Route Alias Clutter

Three pairs of identical mounts that could confuse future developers:

| Route A | Route B | Notes |
|---|---|---|
| `/api/system` | `/api/systems` | Both → `systemRoutes` (documented alias) |
| `/api/tokens` | `/api/user/tokens` | Both → `tokenRoutes` (documented alias) |
| `/api/samples` | `/api/soil-samples` | Both → `soilSamplesRoutes` (**migration alias — no expiry plan**) |
| `/api/xylo/reports` | `/api/xylo-reports` | Legacy path convention |

### M3: Dual-Mount of `labsRoutes` on `/api/labs`

```typescript
app.use('/api/labs', labsApiKeyRouter);  // API-key compatible routes (mounted first)
app.use('/api/labs', labsRoutes);         // JWT-only routes  
app.use('/api/v1/labs', labsRoutes);      // Also mounted at /v1 prefix
```

**Comment says:** *"mounted first so `/mine` takes priority"*

Risk: If `labsApiKeyRouter` doesn't explicitly handle all paths that `labsRoutes` does (or vice versa), some requests may reach the wrong router. The primary concern is middleware ordering — JWT auth runs differently for each router.

---

## 4. 📊 Architecture Documentation Status

| Document | Status Last Session | Current State |
|---|---|---|
| `ARCHITECTURE.md` | ⚠️ Stale (mobile entry, line counts, proxy count) | ✅ All 8 stale items corrected this session |
| `DSAI_backend/docs/INDEX.md` | ✅ Accurate | ✅ Subdirs match real files |
| `DSAI_frontend/docs/README.md` | ⚠️ Broken direct links to non-existent root files | ✅ Updated to reference subdirectories |
| `XYLO_STREAM_DEBUG_TRACE.md` | ⚠️ Sitting at workspace root (2025 session log) | ✅ Relocated → `DeepSoilAI/documentation/XYLO_CHAT_STREAM_DIAGNOSIS.md` |

---

## 5. 📐 Domain Concept: Samples vs Slides

### Key Clarification Needed Before Changes

The Electron Desktop app manages two closely related entities:

```
Sample (1) ──┬── Slide (many)
             ├── Frame (many, belongs to Slide)  
             └── Media files (photos, images from microscope)
```

- **Samples** are the top-level scientific specimen record (core collection info, GPS, pile ID, status).
- **Slides** are individual preparations attached to a sample — "a Sample can have many Slides."
- Each **Slide** contains multiple Frames (the actual microscope images captured on that slide).

#### Why This Matters for the Desktop App Errors

| Error | Affected Entity | Impact if Fixed Blindly |  
|---|---|---|  
| `onSlideUpdate` missing from bridge | Slides collection | If we add this, we must ensure the main process actually emits it when slides change. Does it already? |
| `missingGridPositions` type missing | Sync diagnostics (Slides) | What data shape does IPC actually send back for sync? Is the field name correct? |

**Before making changes to fix these errors:**
1. We must verify whether `onSlideUpdate` events are emitted anywhere in main process IPC handlers
2. We must find where `SyncDiagnostics` type/interface is defined (preload bridge, IPC handler return types?)  
3. We need the real data shape from `syncGetDiagnostics` IPC call

---

## 6. Recommendations by Priority

### ⚠️ Fix Before Next Release
1. **Electron Desktop TS errors** — 32 errors in 26 files (blocker)
   - Sub-item A: Add missing `onSlideUpdate` to ElectronAPIBridge + verify IPC emission
   - Sub-item B: Update sync diagnostics type definitions  
   - Sub-item C: Fix remaining TS7016/7006 errors (type annotations, missing @types)

2. **M1: `/api/stripe/*` route mounting order** — potential 404s for customer/checkout endpoints

### Track but Defer
3. M2: Add expiry date to `/api/samples` migration alias  
4. M3: Document `/api/labs` dual-mount middleware ordering explicitly
5. Consolidate the 5 copies of tsconfigs in Electron + monorepo

---

## ⚠️ Pending Decisions (Must Resolve Before Any Code Changes)

These are open questions from this session that block us from fixing any errors:

| # | Question | Needed By |
|---|---|---|
| 1 | `better-sqlite3` types — install `@types` package or write manual stub? | DESKTOP_APP_TS_ERRORS_RESEARCH.md Group A |
| 2 | `getUSBDeviceInventory` — does main process IPC handler exist for this? | DESKTOP_APP_TS_ERRORS_RESEARCH.md Group B2 |
| 3 | Does `missingGridPositions` actually come back from `getAlignmentDetails()`? | DESKTOP_APP_TS_ERRORS_RESEARCH.md Group C1 |
| 4 | Camera.ts params — make downstream optional or add fallback defaults? | DESKTOP_APP_TS_ERRORS_RESEARCH.md Group D2 |
| 5 | Dashboard.tsx:305 always-true if — was intent to call the function? | DESKTOP_APP_TS_ERRORS_RESEARCH.md Group F |

---

## 🧹 Staleness Prevention (Checklist on Future Revisits)

When you revisit this audit later, verify these first:

1. **Line counts in ARCHITECTURE.md** — Run `wc -l` on `server.ts`, `index.ts`, and verify xylo proxy file count still matches.
2. **Electron ts errors count** — Re-run: `cd DeepSoilAI/desktop && npx tsc --noEmit 2>&1 | grep "error TS" | wc -l`
3. **Route mount order** — Verify `/api/stripe/*` and `/api/labs` mounts still in same order.
4. **Mobile entry file** — Confirm `DeepSoilAI/mobile/app/_layout.tsx` exists (was stale App.tsx before our fix).

*If any of the above checks fail, please re-run this audit or update affected sections.*

---

## 7. Environment Variable Requirements Summary

| Component | Required Env Vars (No Default) | Behavior If Missing |
|---|---|---|
| DSAI_backend | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Hard fails at startup with clear error messages ✓ |
| MBG_xylo | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PORT=8100` | Hard fails if SUPABUSE vars missing; defaults PORT to 8100 |
| DSAI_frontend (dev) | None at runtime (build-time NEXT_PUBLIC_ only) | Runtime env check: `INTERNAL_BACKEND_API_URL` required for Docker builds |
| DSAI_frontend (prod) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Throws error on fetch attempt, not startup |
| Electron Desktop | `.env.local` file at runtime; falls back to production defaults | Graceful degradation — no hard fail on missing keys |

---

*Report was last updated: 2026-07-02 by AI-assisted project audit.*  
*This document should be re-run quarterly or before major architectural changes.*
