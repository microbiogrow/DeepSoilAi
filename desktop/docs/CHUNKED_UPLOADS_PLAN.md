# Chunked/Resumable Uploads Plan

Goal: Support uploads larger than Nginx/Electron defaults (e.g., >25 MB) with resumability and reliability.

## Constraints
- Desktop is Electron (renderer + Node context available).
- Current server proxy upload buffers the entire file (`/storage/upload`). Nginx `client_max_body_size` is 25m.
- Storage is Supabase Storage (S3-compatible semantics behind an abstraction; limited multipart API exposure).

## Options
- TUS protocol (resumable):
  - **Pros:** True resumability, chunked transfers, pause/resume.
  - **Cons:** Requires server-side TUS endpoint; Supabase Storage doesn’t natively expose TUS. Would store chunks server-side before finalizing.
  - **Approach:** Add `POST /storage/tus` endpoints via a TUS server (node-tus) and stream to Supabase using server SDK. Keep metadata (upload id, offsets) in DB.
- Multipart (S3-style):
  - **Pros:** Native to S3; efficient for large files.
  - **Cons:** Supabase Storage does not expose raw multipart API directly; may need server-side use of `@supabase/storage-js` or direct S3 creds (not recommended).
  - **Approach:** Implement server-side multipart manager that proxies multipart to Storage SDK or alternative bucket provider.
- Client-side chunking + sequential uploads:
  - **Pros:** Simple to implement; uses current `/storage/upload` by slicing file and sequentially appending.
  - **Cons:** Requires server-side chunk assembly; resumability needs offsets tracking.
  - **Approach:** Add `/storage/upload-chunk` and `/storage/upload-complete` endpoints. Server assembles chunks and commits to storage. Track upload session state.

## Recommendation (Phase Next)
1. Adopt TUS for desktop uploads via a dedicated TUS server component:
   - Add a `tus` service in the backend (Express + `tus-node-server`).
   - Persist TUS metadata (upload ids, offsets) in DB.
   - On finalize, stream assembled object to Supabase Storage and emit metadata records.
2. Update Nginx:
   - Route `/api/v1/storage/tus/*` to the TUS server.
   - Keep `client_max_body_size` conservative for non-TUS paths.
3. Desktop wiring:
   - Use a TUS client (`tus-js-client`) in the renderer for resumable uploads.
   - Fallback to presigned upload for small files; proxy upload only for special cases.
4. Observability & limits:
   - Enforce per-file size limits; upload progress via IPC; retry/backoff.
   - Add error codes: `UPLOAD_TOO_LARGE`, `UPLOAD_INTERRUPTED`, `UPLOAD_RESUME_FAILED`.

## Roadmap
- Phase A: Prototype TUS server and desktop client; verify >1GB upload in lab conditions.
- Phase B: Add auth and per-user quotas; integrate with metadata services.
- Phase C: Migrate existing non-critical uploads to TUS; keep presigned for small assets.

## Notes
- If TUS is deferred, implement server chunk endpoints with a rolling window and checksum validation to guarantee integrity.
- Document exact CORS and Nginx config for TUS routes.
