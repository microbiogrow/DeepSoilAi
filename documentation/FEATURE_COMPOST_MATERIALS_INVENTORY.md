# FEATURE: Compost Materials Inventory & Volume Batch Builder

**Date:** 2026-11-24 (migration authored) / 2026-11-25 (applied to Supabase)
**Repos:** `DeepSoilAI` (migration + mobile), `DSAI_backend`, `DSAI_Frontend`, `DSAI_mcp`
**Branches:** `feature/compost-inventory` on all four repos (main untouched)

## Intent

Let a user — through the web UI, the mobile app, or a paid-tier MCP agent — record actual compost feedstocks, convert mixed volume/weight/piece inputs into **US 5-gallon bucket equivalents**, detect when a 50-bucket pile is possible, and build the pile from inventory.

This enables the “walk the farm/garden/kitchen and add material as you go” workflow, with the agent doing the bookkeeping.

## Units

```text
1 US 5-gallon bucket = 18.927 L = 0.018927 m³
50 buckets = 946.35 L = 0.94635 m³
```

Guideline per 10 buckets: 1 Hi-N / 3 Green / 6 Woody → per 50 buckets: 5 / 15 / 30.

This is a **soft guideline**. The planner adjusts allocation from C:N and historical batch outcomes.

## Fractional lots

Inventory is a fractional bucket ledger. Any lot can be summed; melon rinds are an example, not a special case. A Hi-N bucket can be composed of many small lots (melon rinds + salad waste + grass + produce waste).

## Input modes

- Volume (`bucket`, `L`, `gal`, `m³`)
- Weight (`kg`, `lb`) → density → volume
- Pieces (`count`) → `volume_per_piece_m3` → volume

Missing density falls back to a conservative category default and marks `mass_is_estimate`.

## Heat-adjusted greens

- C:N < 30 → **Hi-Nitrogen**
- C:N 30–60 → **Greens**
- C:N > 60 → **Woody**

The planner also uses `hot_green_weight` / `cool_green_weight` to shift allocation under temperature conditions.

## Data model

Migration `DeepSoilAI/supabase/migrations/20261124120000_add_material_inventory.sql`:

- `material_definitions` — reusable global + user catalogue (41 global rows seeded)
- `material_inventory` — physical lots
- `compost_inventory_settings` — per-user thresholds/toggles (`auto_build_enabled` false by default)
- `compost_volume_templates` — seeded `TPL-VOL-50`
- `inventory_batches` — proposed/built batch with allocation deviation and outcome telemetry
- `inventory_batch_items` — per-lot provenance
- `pile_build_ingredients` — new provenance columns (`inventory_id`, `original_amount`, `original_unit`, `bucket_equiv`, `batch_id`)

RPCs:

- `consume_inventory_lots(user_id, batch_id)` — atomic proportional decrement
- `build_pile_from_inventory(user_id, name, location, description, batch_id)` — create pile + build + ingredients + consume
- `record_batch_outcome(user_id, batch_id)` — peak temp, turns, days, success rate
- `inventory_touch_updated_at()` trigger helper

New enum labels: `MATERIAL_INVENTORY_ADDED`, `INVENTORY_BATCH_READY`, `INVENTORY_BATCH_BUILT`, `MATERIAL_CONSUMED`, entity types `MATERIAL_INVENTORY`, `INVENTORY_BATCH`.

## API

Backend mount: `/api/inventory`. Existing auth/API keys work (routes use `requireAuth`).

Key endpoints: list/add/update/delete lots, definitions search, settings, volume template, readiness, batch preview, batch build, batch list, outcome.

## MCP

- Backend provider `compostInventory` (tools: listInventory, addInventoryItem, updateInventoryItem, removeInventoryItem, checkBatchReadiness, previewBatch, buildBatchFromInventory)
- Paid gateway tools in `DSAI_mcp/src/tools/inventory.ts`: `list_inventory`, `add_inventory_item`, `update_inventory_item`, `delete_inventory_item`, `list_material_definitions`, `check_batch_readiness`, `preview_inventory_batch`, `build_pile_from_inventory`, `list_inventory_batches`

## Mobile (`DeepSoilAI/mobile`)

Inventory is a stack inside the Compost tab:

- `app/(tabs)/compost/inventory/index.tsx` — lots, bucket totals, readiness, preview/build
- `app/(tabs)/compost/inventory/[lotId].tsx` — edit/delete a lot
- Components: `InventoryLotCard`, `AddInventoryItemModal`, `BatchReadinessPanel`, `BuildBatchModal`
- Data: `src/types/inventory.ts`, `src/lib/api/inventory.ts`, `src/hooks/useInventory.ts`
- Entry points: Compost header button, dashboard quick action, Settings toggles
- Build navigates to `/(tabs)/compost/{pile.id}` and invalidates inventory + piles
- Auto-build remains a preference toggle; scheduler not wired

## Learning loop

Every built batch stores baseline vs. actual allocation, deviation, blended C:N, hot/cool green weighting, weather snapshot, and later outcome telemetry (peak temp, days to finish, turns, success rate). Joined with pile telemetry, MBG can calibrate recipes over time instead of enforcing fixed 1/3/6.

## Applied to Supabase

Applied from the canonical migration:

- `DeepSoilAI/supabase/migrations/20261124120000_add_material_inventory.sql`

The Forgejo **Database Migrate** workflow applied it with `supabase db push` (run #100). It is recorded in `supabase_migrations.schema_migrations` as version `20261124120000`, name `add_material_inventory`.

Verified: 6 tables, 41 definitions, 1 `TPL-VOL-50` template, 4 RPCs, 6 enum labels.

Smoke test: melon-rind lot → batch → `build_pile_from_inventory` → pile created (New → Prep), batch linked, ingredients written, lot consumed. Partial consumption scaled amount/piece_count/mass proportionally. Smoke rows deleted afterward.

Bug fixed: `piece_count` scaling to 0 violated `CHECK (piece_count > 0)`; constraint relaxed to `>= 0`, zero values set to `NULL`, and the RPC reloads the pile before returning so the response shows `Prep`.

## Follow-ups

- Regenerate Supabase TypeScript types (new tables currently cast as `never`)
- Wire auto-build when readiness passes
- Batch-ready calendar/notification event
- Photo-based material ID
- Cross-site / facility inventory flow
- Mobile inventory UI (built in `DeepSoilAI/mobile`; remaining: batch history/cancel, auto-build scheduler)
- API-key scope enforcement (`read:inventory` / `write:inventory`)
- Bulk import / QR / barcode
- Resolved 2026-12-01: `db-migrate.yml` fallback URL fixed; the `libtoupcam.so` inflate failure was transient — Database Migrate run #100 succeeded (see `DB_MIGRATE_CORRUPT_OBJECT_2026-11-26.md`)

## Documentation locations

- `DSAI_backend/docs/features/compost-materials-inventory.md`
- `DSAI_backend/docs/planning/compost-materials-inventory-progress.md`
- `DSAI_frontend/docs/features/compost-materials-inventory.md`
- `DSAI_mcp/docs/COMPOST_INVENTORY_TOOLS.md`
- `DeepSoilAI/mobile/docs/COMPOST_INVENTORY.md`
