const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const redis = require('redis');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');
const multer = require('multer');

const app = express();
const PORT = parseInt(process.env.PORT || '8000', 10);
const API_TOKEN = process.env.API_TOKEN || 'dev-token-123';
// Monitoring: in-memory event buffer
const monitorEvents = [];
const MAX_EVENTS = 200;
function logEvent(evt) {
  const event = { ts: new Date().toISOString(), ...evt };
  monitorEvents.push(event);
  if (monitorEvents.length > MAX_EVENTS) monitorEvents.shift();
}

// Middleware
app.use(cors({
  origin: true, // reflect request origin
  methods: ['GET','POST','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
  credentials: false
}));
app.use(express.json());

// Env
dotenv.config();

// Supabase (service role) for signed URLs
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
let supabase = null;
if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  console.log('Supabase client initialized for signed URL operations');
} else {
  console.log('Supabase env vars missing: signed URL endpoints will return 501');
}

// Multer for proxy uploads (in-memory)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// Database connection
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'deepsoilai_dev',
  user: process.env.DB_USER || 'dev',
  password: process.env.DB_PASSWORD || 'dev123',
});

// Redis connection (disabled for now to get API working)
let redisClient = null;
console.log('Redis disabled for development - API will work without Redis');

// In-memory change log for sync delta
// Each entry: { id, type, op: 'created'|'updated'|'deleted', ts: ISO8601, data }
const changeLog = [];
function addChange(op, type, id, data) {
  const entry = { id, type, op, ts: new Date().toISOString(), data };
  changeLog.push(entry);
}

// Simple auth middleware for write endpoints (dev only)
function requireAuth(req, res, next) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) {
    logEvent({ route: 'sync/changes', method: 'POST', status: 401, detail: 'Missing bearer token' });
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing bearer token' });
  }
  const token = auth.slice('Bearer '.length);
  if (token !== API_TOKEN) {
    logEvent({ route: 'sync/changes', method: 'POST', status: 403, detail: 'Invalid token' });
    return res.status(403).json({ error: 'FORBIDDEN', message: 'Invalid token' });
  }
  return next();
}

// Auth: Login to obtain a dev token
app.post('/api/v1/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'INVALID_REQUEST', message: 'email and password are required' });
  }
  // For development, any credentials return a static token
  const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(); // 12h
  return res.json({ token: API_TOKEN, expiresAt });
});

// Health check endpoint
app.get('/api/health', async (req, res) => {
  try {
    // Check database connection
    const dbResult = await pool.query('SELECT NOW()');
    
    // Check Redis connection (optional)
    let redisStatus = 'not_available';
    if (redisClient) {
      try {
        await redisClient.ping();
        redisStatus = 'connected';
      } catch (redisError) {
        redisStatus = 'error';
        console.log('Redis ping failed:', redisError.message);
      }
    }
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      database: 'connected',
      redis: redisStatus,
      services: {
        database: dbResult.rows[0].now,
        redis: redisStatus
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Storage: Signed download URL
// POST /api/v1/storage/signed-download
// Body: { bucket: string, path: string, expiresInSeconds?: number }
app.post('/api/v1/storage/signed-download', async (req, res) => {
  try {
    if (!supabase) {
      return res.status(501).json({ error: 'SIGNED_URLS_NOT_CONFIGURED' });
    }
    const { bucket, path, expiresInSeconds = 3600 } = req.body || {};
    if (!bucket || !path) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket and path are required' });
    }
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expiresInSeconds);
    if (error) {
      return res.status(500).json({ error: 'SIGNED_URL_ERROR', message: error.message });
    }
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    return res.json({ url: data.signedUrl, expiresAt });
  } catch (err) {
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Storage: Presigned upload URL
// POST /api/v1/storage/presigned-upload
// Body: { bucket: string, path: string }
app.post('/api/v1/storage/presigned-upload', async (req, res) => {
  try {
    if (!supabase) {
      return res.status(501).json({ error: 'SIGNED_UPLOAD_NOT_CONFIGURED' });
    }
    const { bucket, path } = req.body || {};
    if (!bucket || !path) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket and path are required' });
    }
    const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);
    if (error) {
      return res.status(500).json({ error: 'SIGNED_UPLOAD_ERROR', message: error.message });
    }
    // data: { signedUrl, token }
    // Client should upload using Supabase SDK or HTTP POST to signedUrl with token.
    return res.json({ url: data.signedUrl, token: data.token });
  } catch (err) {
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Storage: Server-side proxy upload (multipart/form-data)
// POST /api/v1/storage/upload
// Form fields: bucket (text), path (text), file (binary)
app.post('/api/v1/storage/upload', upload.single('file'), async (req, res) => {
  try {
    if (!supabase) {
      return res.status(501).json({ error: 'UPLOAD_PROXY_NOT_CONFIGURED' });
    }
    const bucket = req.body.bucket;
    const path = req.body.path;
    const file = req.file;
    if (!bucket || !path || !file) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'bucket, path, and file are required' });
    }
    const blob = new Blob([file.buffer], { type: file.mimetype });
    const { data, error } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType: file.mimetype,
      upsert: true,
    });
    if (error) {
      return res.status(500).json({ error: 'UPLOAD_PROXY_ERROR', message: error.message });
    }
    return res.json({ path: data.path });
  } catch (err) {
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Sync: Delta endpoint (scaffold)
// GET /api/v1/sync/delta?since=ISO8601&limit=100&cursor=opaque
// Returns created, updated, tombstones arrays with pagination cursor
app.get('/api/v1/sync/delta', async (req, res) => {
  try {
    const since = req.query.since; // ISO 8601 string or undefined
    const limit = parseInt(req.query.limit || '100', 10);
    const cursor = req.query.cursor || null; // opaque pagination token

    // Basic validation
    if (Number.isNaN(limit) || limit <= 0 || limit > 1000) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'limit must be between 1 and 1000' });
    }

    // NOTE: This is a scaffold. In production, query your change log/version tables
    // filtered by `since` and/or `cursor`, and return paginated results.
    // Here we return a deterministic stub response for UI/client integration.
    const now = new Date().toISOString();
    const stubCreated = [
      {
        id: 'sample-001',
        type: 'sample',
        updatedAt: now,
        data: { name: 'Soil-001', gps: { lat: 40.7128, lon: -74.006 } }
      }
    ];
    const stubUpdated = [
      {
        id: 'slide-abc',
        type: 'slide',
        updatedAt: now,
        data: { sampleId: 'sample-001', name: 'Slide-1', magnification: '40x' }
      }
    ];
    const stubTombstones = [
      {
        id: 'image-old-123',
        type: 'image',
        deletedAt: now
      }
    ];

    const response = {
      since: since || null,
      cursor: cursor || 'cursor-0001',
      hasMore: false,
      limit,
      created: stubCreated,
      updated: stubUpdated,
      tombstones: stubTombstones,
    };

    return res.json(response);
  } catch (err) {
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Sample endpoints
app.get('/api/samples', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM samples ORDER BY created_at DESC LIMIT 10');
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/samples', async (req, res) => {
  try {
    const { name, type, description, gps_coordinates } = req.body;
    const result = await pool.query(
      'INSERT INTO samples (name, type, description, gps_coordinates, collection_date) VALUES ($1, $2, $3, $4, NOW()) RETURNING *',
      [name, type, description, gps_coordinates]
    );
    const created = result.rows[0];
    addChange('created', 'sample', created.id?.toString?.() || created.id, created);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/samples/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM samples WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Sample not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Slide endpoints
app.get('/api/samples/:sampleId/slides', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM slides WHERE sample_id = $1 ORDER BY created_at DESC',
      [req.params.sampleId]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/slides', async (req, res) => {
  try {
    const { sample_id, name, magnification, material_weight, dilution_volume, drop_volume } = req.body;
    const result = await pool.query(
      'INSERT INTO slides (sample_id, name, magnification, material_weight, dilution_volume, drop_volume, preparation_date) VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *',
      [sample_id, name, magnification, material_weight, dilution_volume, drop_volume]
    );
    const created = result.rows[0];
    addChange('created', 'slide', created.id?.toString?.() || created.id, created);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Frame endpoints
app.get('/api/slides/:slideId/frames', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM frames WHERE slide_id = $1 ORDER BY position_x, position_y',
      [req.params.slideId]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/frames', async (req, res) => {
  try {
    const { slide_id, position_x, position_y } = req.body;
    const result = await pool.query(
      'INSERT INTO frames (slide_id, position_x, position_y) VALUES ($1, $2, $3) RETURNING *',
      [slide_id, position_x, position_y]
    );
    const created = result.rows[0];
    addChange('created', 'frame', created.id?.toString?.() || created.id, created);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Deletion (tombstone) stub for samples
app.delete('/api/samples/:id', async (req, res) => {
  try {
    const id = req.params.id;
    // Attempt deletion if table exists; ignore error for local mock
    try {
      await pool.query('DELETE FROM samples WHERE id = $1', [id]);
    } catch (e) {
      console.warn('Delete stub: samples table not available or deletion failed, continuing to emit tombstone');
    }
    addChange('deleted', 'sample', id, null);
    res.json({ ok: true, id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Media endpoints
app.get('/api/frames/:frameId/media', async (req, res) => {
  try {
    const imagesResult = await pool.query(
      'SELECT * FROM images WHERE frame_id = $1 ORDER BY capture_date DESC',
      [req.params.frameId]
    );
    const videosResult = await pool.query(
      'SELECT * FROM videos WHERE frame_id = $1 ORDER BY capture_date DESC',
      [req.params.frameId]
    );
    res.json({
      images: imagesResult.rows,
      videos: videosResult.rows
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Camera endpoints (mock)
app.get('/api/cameras', (req, res) => {
  res.json([
    {
      id: 'nikon-ds-fi3',
      name: 'Nikon DS-Fi3',
      type: 'microscope',
      manufacturer: 'Nikon',
      resolution: '1920x1080',
      connected: true
    },
    {
      id: 'generic-usb',
      name: 'Generic USB Camera',
      type: 'usb',
      manufacturer: 'Generic',
      resolution: '1280x720',
      connected: false
    }
  ]);
});

app.post('/api/cameras/:id/connect', (req, res) => {
  res.json({
    success: true,
    message: `Camera ${req.params.id} connected successfully`,
    camera: {
      id: req.params.id,
      connected: true,
      settings: {
        exposure: 100,
        gain: 1.0,
        focus: 0.5
      }
    }
  });
});

// Analysis endpoints (mock)
app.post('/api/analysis/upload', (req, res) => {
  res.json({
    id: 'analysis-123',
    status: 'uploaded',
    message: 'Image uploaded for analysis',
    estimatedTime: '2-3 minutes'
  });
});

app.get('/api/v1/sync/delta', async (req, res) => {
  try {
    const sinceStr = req.query.since;
    const limit = parseInt(req.query.limit || '100', 10);
    const cursorStr = req.query.cursor || null;

    if (Number.isNaN(limit) || limit <= 0 || limit > 1000) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'limit must be between 1 and 1000' });
    }

    // Cursor is an ISO timestamp string (opaque to clients). If provided, it overrides since.
    const since = cursorStr ? new Date(cursorStr) : (sinceStr ? new Date(sinceStr) : null);
    if (since && isNaN(since.getTime())) {
      return res.status(400).json({ error: 'INVALID_REQUEST', message: 'since/cursor must be ISO 8601 timestamp' });
    }

    // Filter changeLog by timestamp
    const filtered = changeLog.filter((e) => {
      if (!since) return true;
      const ets = new Date(e.ts).getTime();
      return ets > since.getTime();
    });

    // Partition by op
    const created = filtered.filter((e) => e.op === 'created').slice(0, limit).map((e) => ({
      id: e.id,
      type: e.type,
      updatedAt: e.ts,
      data: e.data,
    }));
    const updated = filtered.filter((e) => e.op === 'updated').slice(0, limit).map((e) => ({
      id: e.id,
      type: e.type,
      updatedAt: e.ts,
      data: e.data,
    }));
    const tombstones = filtered.filter((e) => e.op === 'deleted').slice(0, limit).map((e) => ({
      id: e.id,
      type: e.type,
      deletedAt: e.ts,
    }));

    // Compute next cursor as the max ts seen
    const maxTs = filtered.reduce((max, e) => (e.ts > max ? e.ts : max), since ? since.toISOString() : '');
    const hasMore = filtered.length > Math.max(created.length, updated.length, tombstones.length);

    return res.json({
      since: since ? since.toISOString() : null,
      cursor: maxTs || null,
      hasMore,
      limit,
      created,
      updated,
      tombstones,
    });
  } catch (err) {
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Sync: Accept batched changes from desktop client
// POST /api/v1/sync/changes
// Body: { created: [{id,type,updatedAt,version,data}], updated: [...], deleted: [{id,type,deletedAt,version}] }
app.post('/api/v1/sync/changes', requireAuth, async (req, res) => {
  try {
    const { created = [], updated = [], deleted = [] } = req.body || {};
    const conflicts = [];

    // Helper to get latest ts for entity from changeLog
    const getLatestTs = (id, type) => {
      const entries = changeLog.filter(e => e.id === id && e.type === type);
      if (entries.length === 0) return null;
      return entries.reduce((max, e) => (e.ts > max ? e.ts : max), entries[0].ts);
    };

    // Process created
    for (const c of created) {
      // If already exists with newer ts, conflict
      const latest = getLatestTs(c.id, c.type);
      if (latest && new Date(c.updatedAt).getTime() < new Date(latest).getTime()) {
        conflicts.push({ type: c.type, id: c.id, clientVersion: c.version, serverVersion: null, message: 'STALE_WRITE (create)', clientData: c.data });
        continue;
      }
      addChange('created', c.type, c.id, c.data);
    }

    // Process updated
    for (const u of updated) {
      const latest = getLatestTs(u.id, u.type);
      if (latest && new Date(u.updatedAt).getTime() < new Date(latest).getTime()) {
        conflicts.push({ type: u.type, id: u.id, clientVersion: u.version, serverVersion: null, message: 'STALE_WRITE', clientData: u.data });
        continue;
      }
      addChange('updated', u.type, u.id, u.data);
    }

    // Process deleted
    for (const d of deleted) {
      const latest = getLatestTs(d.id, d.type);
      if (latest && new Date(d.deletedAt).getTime() < new Date(latest).getTime()) {
        conflicts.push({ type: d.type, id: d.id, clientVersion: d.version, serverVersion: null, message: 'STALE_WRITE (delete)', clientData: null });
        continue;
      }
      addChange('deleted', d.type, d.id, null);
    }

    if (conflicts.length > 0) {
      logEvent({ route: 'sync/changes', method: 'POST', status: 409, counts: { created: created.length, updated: updated.length, deleted: deleted.length }, conflicts: conflicts.length });
      return res.status(409).json({ error: 'CONFLICT_DETECTED', message: 'One or more conflicts detected', conflicts });
    }
    logEvent({ route: 'sync/changes', method: 'POST', status: 200, counts: { created: created.length, updated: updated.length, deleted: deleted.length } });
    return res.json({ ok: true, accepted: { created: created.length, updated: updated.length, deleted: deleted.length } });
  } catch (err) {
    logEvent({ route: 'sync/changes', method: 'POST', status: 500, detail: err.message });
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
  }
});

// Monitoring: expose recent events
app.get('/api/v1/monitor/events', (req, res) => {
  const limit = Math.max(1, Math.min(200, parseInt(req.query.limit || '50', 10)));
  const events = monitorEvents.slice(Math.max(0, monitorEvents.length - limit));
  res.json({ events, total: monitorEvents.length });
});

// Start server
app.listen(PORT, () => {
  console.log(`Mock API listening on http://localhost:${PORT}`);
});