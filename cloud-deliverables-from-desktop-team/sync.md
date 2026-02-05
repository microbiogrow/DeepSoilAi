# Sync Semantics

- Strategy: Last-write-wins by `(version, updatedAt)`.
- Flows:
  - Create: client sends `version=1`; server assigns `updatedAt`.
  - Update: client increments `version`; server validates and updates.
  - Delete: server emits tombstone `{ id, type, deletedAt }`.
- Conflicts: Respond `409` with conflicts list; desktop UI shows badges and offers resolution (accept server or force client).
- Delta: Return `created[]`, `updated[]`, `tombstones[]` with `cursor`, `hasMore`, `limit`.
