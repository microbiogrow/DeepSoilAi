/**
 * Retry policy for the media upload outbox.
 * Pure functions so the backoff behaviour can be unit-tested without Electron
 * or SQLite.
 */

export const MEDIA_UPLOAD_MAX_RETRIES = 5;
export const MEDIA_UPLOAD_BASE_DELAY_MS = 30_000;
export const MEDIA_UPLOAD_MAX_DELAY_MS = 30 * 60_000;

/** Exponential backoff: 30s, 60s, 2m, 4m, 8m (capped at 30m). */
export function computeUploadBackoffMs(retryCount: number): number {
  const attempt = Math.max(0, Math.floor(retryCount));
  return Math.min(MEDIA_UPLOAD_MAX_DELAY_MS, MEDIA_UPLOAD_BASE_DELAY_MS * 2 ** attempt);
}

export function nextUploadAttemptAt(retryCount: number, nowMs = Date.now()): string {
  return new Date(nowMs + computeUploadBackoffMs(retryCount)).toISOString();
}

export function isUploadEligible(
  entry: { status: string; retry_count: number; next_attempt_at?: string | null },
  nowMs = Date.now(),
  maxRetries = MEDIA_UPLOAD_MAX_RETRIES,
): boolean {
  if (entry.status !== 'pending' && entry.status !== 'failed') return false;
  if (entry.retry_count >= maxRetries) return false;
  if (entry.next_attempt_at) {
    const next = Date.parse(entry.next_attempt_at);
    if (Number.isFinite(next) && next > nowMs) return false;
  }
  return true;
}
