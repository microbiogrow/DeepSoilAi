# Compost Materials Inventory — Mobile

**Status:** implemented in `DeepSoilAI/mobile`.
**Branch:** `feature/compost-inventory`

## Where it lives

Inventory is a stack inside the Compost tab, not a new top-level tab:

- `app/(tabs)/compost/inventory/index.tsx`
- `app/(tabs)/compost/inventory/[lotId].tsx`
- `app/(tabs)/compost/inventory/_layout.tsx`

Entry points:

- Compost header button: **Inventory**
- Dashboard quick action: **Inventory**
- Settings section: **Compost Inventory** (target buckets, guideline, dry-down toggle, auto-build toggle)

## Data layer

- `src/types/inventory.ts` — mirrors the web types and backend snake_case responses
- `src/lib/api/inventory.ts` — calls `/api/inventory/*` through the existing bearer-token client
- `src/lib/api/queryKeys.ts` — inventory namespace
- `src/hooks/useInventory.ts` — list/detail/add/update/delete/settings/readiness/preview/build/batches

No new auth layer and no direct Supabase writes.

## UI

- `InventoryLotCard` — lot, input amount/unit, bucket equivalent, effective category, readiness, C:N, mass estimate
- `AddInventoryItemModal` — Volume / Weight / Pieces tabs; units bucket/L/gal, kg/lb, piece; source, moisture, readiness, location, notes
- `BatchReadinessPanel` — 50-bucket readiness, category saturation bars, warnings, adjusted allocation
- `BuildBatchModal` — pile name/location/description, confirms allocation and consumes lots

## Behavior

- Readiness: `GET /api/inventory/readiness` → `{ plan }`
- Preview: `POST /api/inventory/batches/preview` → `{ batch, plan }`
- Build: `POST /api/inventory/batches` → `{ pile, build, batch }`
- After build, navigate to `/(tabs)/compost/{pile.id}` and invalidate inventory + piles.
- The 1/3/6 guideline is shown as a soft baseline; the panel shows the adjusted allocation and blended C:N.
- Auto-build is a preference toggle only; the backend scheduler is not wired.

## Tests

`npm run typecheck` clean.
`npm run smoke:contract` passes 14 checks, including:

- pieces payload uses `unit: 'piece'` + `piece_count`
- readiness unwraps `{ plan }`
- preview unwraps `{ batch, plan }`
- build unwraps `{ pile, build, batch }`

## Follow-ups

- Wire auto-build when readiness passes
- Show `proposed` batches with cancel/delete
- Batch-ready notification / calendar event
- Photo-based material identification
- Bulk import / QR / barcode
