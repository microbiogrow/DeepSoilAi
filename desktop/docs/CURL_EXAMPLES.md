# Curl Examples

## Health
```bash
curl -sS https://api.deepsoil.ai/api/v1/health | jq .
```

## Storage: Signed Download
```bash
# Success
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/signed-download \
  -H "Content-Type: application/json" \
  -d '{"bucket":"sample-media","path":"test/uploads/cli-upload-2026-02-03.jpg"}' | jq .

# Error: missing bucket/path (400)
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/signed-download \
  -H "Content-Type: application/json" \
  -d '{}' | jq .
```

## Storage: Presigned Upload
```bash
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/presigned-upload \
  -H "Content-Type: application/json" \
  -d '{"bucket":"sample-media","path":"test/uploads/cli-example.jpg"}' | jq .

# Error: missing bucket/path (400)
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/presigned-upload \
  -H "Content-Type: application/json" \
  -d '{}' | jq .

# Error: unauthorized (401) — if auth is required
# Example payload:
# { "error": "UNAUTHORIZED", "message": "Missing token" }
```

## Storage: Proxy Upload
```bash
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/upload \
  -F bucket=sample-media \
  -F path=test/uploads/cli-upload-2026-02-03.jpg \
  -F file=@/path/to/local/image.jpg | jq .

# Error: missing file (400)
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/upload \
  -F bucket=sample-media \
  -F path=test/uploads/missing-file.jpg | jq .

# Error: forbidden (403) — insufficient permissions
# Example payload:
# { "error": "FORBIDDEN", "message": "Role lacks write access" }
```

## Sync: Delta
```bash
# Since
curl -sS "http://localhost:8000/api/v1/sync/delta?since=2026-02-03T00:00:00Z&limit=100" | jq .

# Cursor
curl -sS "http://localhost:8000/api/v1/sync/delta?cursor=2026-02-03T00:00:00Z&limit=100" | jq .

# Error: invalid limit (400)
curl -sS "http://localhost:8000/api/v1/sync/delta?limit=0" | jq .
```

Notes:
- Health and storage use `https://api.deepsoil.ai`; the mock sync API runs locally at `http://localhost:8000`.
- Error shapes follow [docs/ERROR_CODES.md](ERROR_CODES.md).
- If health fails on `www.deepsoil.ai`, use `api.deepsoil.ai` instead.
