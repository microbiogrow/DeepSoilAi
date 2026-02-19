# API Error Codes

This document lists common error codes and shapes returned by the DeepSoilAI API.

## Error Shape
```json
{
  "error": "CODE",
  "message": "Human-readable description"
}
```

## Storage Endpoints
- `INVALID_REQUEST`: Missing or invalid parameters.
- `SIGNED_URLS_NOT_CONFIGURED`: Supabase env missing for signed download.
- `SIGNED_UPLOAD_NOT_CONFIGURED`: Supabase env missing for presigned upload.
- `SIGNED_URL_ERROR`: Failure generating signed download URL.
- `SIGNED_UPLOAD_ERROR`: Failure generating presigned upload URL.
- `UPLOAD_PROXY_NOT_CONFIGURED`: Supabase env missing for proxy upload.
- `UPLOAD_PROXY_ERROR`: Failure uploading via proxy.

## Sync Endpoints
- `INVALID_REQUEST`: Bad `limit` range or malformed `since/cursor`.
- `INTERNAL_ERROR`: Unexpected server error.
- `CONFLICT`: For write endpoints (future), stale version compared to server.

## HTTP Status
- `400`: Client error, invalid parameters.
- `404`: Not found (object missing).
- `409`: Conflict (stale client write).
- `500`: Internal server error.
- `501`: Not configured (feature disabled or missing env).
