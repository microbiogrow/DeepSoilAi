# Mirror Storage Signed URL Endpoints to Production Backend

This documents how to add the same endpoints provided by the local `mock-api` to the production backend behind `https://api.deepsoil.ai/api/v1`.

## Endpoints
- `POST /api/v1/storage/signed-download` → returns `{ url, expiresAt }`
- `POST /api/v1/storage/presigned-upload` → returns `{ url, token }`

## Environment Variables (server-only)
- `SUPABASE_URL` = `https://<project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` = service role key from Supabase

These must be set on the production backend host/container. Do not expose service role keys to clients.

## Express Snippet (TypeScript/JavaScript)
```ts
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Signed download
app.post('/api/v1/storage/signed-download', async (req, res) => {
  try {
    const { bucket, path, expiresInSeconds = 3600 } = req.body || {};
    if (!bucket || !path) return res.status(400).json({ error: 'INVALID_REQUEST' });
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
    if (error) return res.status(500).json({ error: 'SIGNED_URL_ERROR', message: error.message });
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    res.json({ url: data.signedUrl, expiresAt });
  } catch (err: any) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Presigned upload
app.post('/api/v1/storage/presigned-upload', async (req, res) => {
  try {
    const { bucket, path } = req.body || {};
    if (!bucket || !path) return res.status(400).json({ error: 'INVALID_REQUEST' });
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
    if (error) return res.status(500).json({ error: 'SIGNED_UPLOAD_ERROR', message: error.message });
    res.json({ url: data.signedUrl, token: data.token });
  } catch (err: any) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});
```

## Nginx (already in place)
No special Nginx changes required if your proxy forwards `/api/` to the backend. Verify health keeps working:
```
curl -sS https://api.deepsoil.ai/api/v1/health
```

## CORS
Ensure CORS allows `https://www.deepsoil.ai` for POST requests to these endpoints.

## Verification
- Signed download:
```
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/signed-download \
  -H 'Content-Type: application/json' \
  -d '{"bucket":"<bucket>","path":"<path>","expiresInSeconds":3600}'
```
- Presigned upload:
```
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/presigned-upload \
  -H 'Content-Type: application/json' \
  -d '{"bucket":"<bucket>","path":"uploads/example.jpg"}'
```

## Notes
- Keep buckets public/private as-is for now; these endpoints enable a later switch to private without breaking clients.
- Client-side uses `uploadToSignedUrl(path, token, file)` via the Supabase SDK with `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`.
