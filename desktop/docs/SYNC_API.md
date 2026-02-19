# Sync Delta API

**Endpoint:** `GET /api/v1/sync/delta`

Fetch changes since a point in time or using a cursor for pagination.

## Query Parameters
- `since` (ISO 8601, optional): timestamp to fetch changes since. Ignored if `cursor` is provided.
- `limit` (int, optional, default 100, max 1000): max records per category.
- `cursor` (string, optional): opaque pagination token.

## Response
```json
{
  "since": "2026-02-03T12:00:00.000Z",
  "cursor": "cursor-0001",
  "hasMore": false,
  "limit": 100,
  "created": [
    { "id": "sample-001", "type": "sample", "updatedAt": "2026-02-03T12:34:56.000Z", "data": { "name": "Soil-001" } }
  ],
  "updated": [
    { "id": "slide-abc", "type": "slide", "updatedAt": "2026-02-03T12:34:56.000Z", "data": { "sampleId": "sample-001", "name": "Slide-1" } }
  ],
  "tombstones": [
    { "id": "image-old-123", "type": "image", "deletedAt": "2026-02-03T12:34:56.000Z" }
  ]
}
```

## Curl Examples
```bash
# Fetch changes since timestamp
curl -sS "http://localhost:8000/api/v1/sync/delta?since=2026-02-03T00:00:00Z&limit=100" | jq .

# Fetch next page using cursor
curl -sS "http://localhost:8000/api/v1/sync/delta?cursor=cursor-0001&limit=100" | jq .
```

## Error Responses
- `400 INVALID_REQUEST`: bad `limit` range or malformed params
- `500 INTERNAL_ERROR`: unexpected server error

### Curl Error Examples
```bash
# Error: invalid limit (400)
curl -sS "http://localhost:8000/api/v1/sync/delta?limit=0" | jq .

# Error: malformed since (400)
curl -sS "http://localhost:8000/api/v1/sync/delta?since=not-a-date&limit=10" | jq .

# Error: unexpected server
# (simulate by stopping mock API or causing an internal throw)
# curl -sS "http://localhost:8000/api/v1/sync/delta?since=2026-02-03T00:00:00Z" | jq .
```

## Notes
- Use `cursor` for reliable pagination across large change sets.
- `since` is best-effort; prefer `cursor` once established for repeatable deltas.
- Entity `type` values should match cloud schema (e.g., `sample`, `slide`, `image`, `video`).

## More Examples
- See additional curl commands in [docs/CURL_EXAMPLES.md](docs/CURL_EXAMPLES.md).
