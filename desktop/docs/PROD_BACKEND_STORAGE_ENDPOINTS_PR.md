# PR: Add Storage Signed URL Endpoints to Production Backend

**Summary**
- Add storage endpoints to support downloads and uploads without exposing service role secrets:
  - `POST /api/v1/storage/signed-download` → `{ url, expiresAt }`
  - `POST /api/v1/storage/presigned-upload` → `{ url, token }`
  - `POST /api/v1/storage/upload` (server-side proxy) → `{ path }`

**Changes**
- Initialize Supabase server client with service role key.
- Implement minimal validation and error handling consistent with existing API.
- Add server-side multipart handler (`multer`) to proxy uploads directly to Supabase.

**Env (Server-only)**
- `SUPABASE_URL`: e.g., `https://<project-ref>.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY`: service role key from Supabase
- Optional: `MAX_UPLOAD_SIZE_MB` (default 10)

**Code Diff (Express/TypeScript)**
> Apply in your backend server file (e.g., `server.ts` or `routes/storage.ts`).
```ts
import { createClient } from '@supabase/supabase-js';
import multer from 'multer';

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Multer in-memory storage for proxy upload
const upload = multer({ storage: multer.memoryStorage() });

// POST /api/v1/storage/signed-download
app.post('/api/v1/storage/signed-download', async (req, res) => {
  try {
    const { bucket, path, expiresInSeconds = 3600 } = req.body || {};
    if (!bucket || !path) return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket and path are required' });
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
    if (error) return res.status(500).json({ error: 'SIGNED_URL_ERROR', message: error.message });
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    res.json({ url: data.signedUrl, expiresAt });
  } catch (err: any) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// POST /api/v1/storage/presigned-upload
app.post('/api/v1/storage/presigned-upload', async (req, res) => {
  try {
    const { bucket, path } = req.body || {};
    if (!bucket || !path) return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket and path are required' });
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
    if (error) return res.status(500).json({ error: 'SIGNED_UPLOAD_ERROR', message: error.message });
    res.json({ url: data.signedUrl, token: data.token });
  } catch (err: any) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// POST /api/v1/storage/upload (server-side proxy)
// Form-data fields: bucket, path, file
app.post('/api/v1/storage/upload', upload.single('file'), async (req, res) => {
  try {
    const bucket = req.body?.bucket;
    const path = req.body?.path;
    const file = req.file;
    if (!bucket || !path || !file) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket, path and file are required' });
    }
    const contentType = file.mimetype || 'application/octet-stream';
    const { error } = await supabase.storage.from(bucket).upload(path, file.buffer, {
      contentType,
      upsert: true,
    });
    if (error) return res.status(500).json({ error: 'UPLOAD_PROXY_ERROR', message: error.message });
    res.json({ path });
  } catch (err: any) {
    res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});
```

**CORS**
- Ensure `https://www.deepsoil.ai` is allowed for POST to these endpoints.
- Allow `Content-Type`, `Authorization`, and typical custom headers.
- If proxy upload is used from browser, ensure `multipart/form-data` POST is allowed.

**Verification (Production)**
```bash
# Signed download
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/signed-download \
  -H 'Content-Type: application/json' \
  -d '{"bucket":"<bucket>","path":"<path>","expiresInSeconds":3600}'

# Presigned upload
curl -sS -X POST https://api.deepsoil.ai/api/v1/storage/presigned-upload \
  -H 'Content-Type: application/json' \
  -d '{"bucket":"<bucket>","path":"uploads/example.jpg"}'

# Proxy upload (server-side)
curl -sS -F bucket=sample-media \
  -F path=test/uploads/example.jpg \
  -F file=@/path/to/local.jpg \
  https://api.deepsoil.ai/api/v1/storage/upload

# Then confirm via public CDN (if bucket is public)
curl -I "https://<project-ref>.supabase.co/storage/v1/object/public/sample-media/test/uploads/example.jpg"
```

**Client Integration (Renderer)**
- Uses `uploadToSignedUrl(path, token, file)` via Supabase SDK with:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Fallback option: hit `POST /api/v1/storage/upload` with `multipart/form-data` if presigned flow is not available.

**Risks / Notes**
- No DB schema changes required.
- Bucket visibility can remain unchanged now; endpoints enable later switch to private.
- Keep service role key strictly server-side.
- Set Nginx `client_max_body_size 20M;` (or higher) on `api.deepsoil.ai` vhost to allow larger uploads.
- Enforce max file size on server and validate `Content-Type` as needed.
