import { createClient, SupabaseClient } from '@supabase/supabase-js';

export type SignedDownloadRequest = {
  bucket: string;
  path: string;
  expiresInSeconds?: number;
};

export type SignedDownloadResponse = {
  url: string;
  expiresAt: string;
};

export type PresignedUploadRequest = {
  bucket: string;
  path: string;
  expected_size_bytes?: number;
};

export type PresignedUploadResponse = {
  url: string;
  token: string;
};

function getApiBase(): string {
  const envBase = (import.meta as any)?.env?.VITE_API_BASE_URL as string | undefined;
  return envBase || 'https://api.deepsoil.ai/api/v1';
}

export async function getSignedDownload(req: SignedDownloadRequest): Promise<SignedDownloadResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  if (anyWindow?.electronAPI?.apiFetch) {
    const r = await anyWindow.electronAPI.apiFetch('/storage/signed-download', { method: 'POST', body: JSON.stringify(req) });
    if (!r?.ok) throw new Error(`Signed download failed: ${r?.status || 0}`);
    return r.body as SignedDownloadResponse;
  }
  const res = await fetch(`${getApiBase()}/storage/signed-download`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Signed download failed: ${res.status} ${text}`);
  }
  return res.json();
}

// Note: Upload flow using token requires Supabase SDK or server-side proxy.
// This scaffolds retrieval of the signed upload URL; actual file upload wiring will follow.
export async function getPresignedUpload(req: PresignedUploadRequest): Promise<PresignedUploadResponse> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyWindow: any = window as any;
  if (anyWindow?.electronAPI?.apiFetch) {
    const r = await anyWindow.electronAPI.apiFetch('/storage/presigned-upload', { method: 'POST', body: JSON.stringify(req) });
    if (!r?.ok) throw new Error(`Presigned upload failed: ${r?.status || 0}`);
    return r.body as PresignedUploadResponse;
  }
  const res = await fetch(`${getApiBase()}/storage/presigned-upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Presigned upload failed: ${res.status} ${text}`);
  }
  return res.json();
}

let supabaseClient: SupabaseClient | null = null;
function getSupabaseClient(): SupabaseClient {
  if (!supabaseClient) {
    const url = (import.meta as any)?.env?.VITE_SUPABASE_URL as string | undefined;
    const anon = (import.meta as any)?.env?.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!url || !anon) {
      throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
    }
    supabaseClient = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseClient;
}

// Upload a file via the signed upload URL token using Supabase SDK.
// Usage: await uploadViaSignedUrl({ bucket, path }, fileOrBlob)
export async function uploadViaSignedUrl(req: PresignedUploadRequest, file: File | Blob): Promise<{ path: string } | null> {
  const requestWithSize: PresignedUploadRequest = {
    ...req,
    expected_size_bytes:
      typeof req.expected_size_bytes === 'number'
        ? req.expected_size_bytes
        : ((file as File).size || 0),
  };

  const { token } = await getPresignedUpload(requestWithSize);
  const client = getSupabaseClient();
  const { data, error } = await client.storage
    .from(req.bucket)
    .uploadToSignedUrl(req.path, token, file);
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }
  return data;
}

// Fallback: upload via server-side proxy endpoint (multipart/form-data)
export async function uploadViaProxy(req: PresignedUploadRequest, file: File | Blob): Promise<{ path: string }> {
  const form = new FormData();
  form.append('bucket', req.bucket);
  form.append('path', req.path);
  form.append('file', file as any);
  const res = await fetch(`${getApiBase()}/storage/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Proxy upload failed: ${res.status} ${text}`);
  }
  return res.json();
}
