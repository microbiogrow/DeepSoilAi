# Sample Alignment Flow

Goal: Ensure desktop records align with cloud samples and slides for seamless sync.

## IDs & Alignment
- **Cloud IDs:** The delta API returns stable `id` values for entities.
- **Desktop alignment:** We upsert into local tables using the same `id`. No mapping table needed.
- **Slides:** Ensure `sample_id` is present in delta for slides; upsert uses it.

## Desktop → Cloud Linking
- When desktop creates new samples/slides, prefer server-generated IDs (future write API). Until then:
  - Use locally generated IDs with a `sync` user context.
  - On first successful upsync, server returns canonical ID; desktop updates local `id` to match.

## Processing Outputs
- When saving media files, include `sampleId`, `slideId`, and `gridPosition`.
- Delta upserts ensure these parent entities exist locally before media alignment.

## Edge Cases
- **Missing parent:** If a slide delta lacks `sample_id`, skip upsert.
- **Deleted parent:** Tombstone for a sample implies hiding/removing its slides/media locally.
- **Conflicts:** Apply LWW per SYNC_CONFLICT_POLICY.md.

## UI
- `/sync-test` shows deltas and applied counts. Future: per-sample alignment status.
