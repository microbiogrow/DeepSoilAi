/**
 * Outbox diagnostic utilities.
 *
 * Pure functions for classifying outbox rows and building
 * user-facing status messages.
 */

export interface OutboxDiagnostic {
  reason: string;
  retryable: boolean;
  nextAttemptHint: string;
}

export function classifyOutbox(row: any): OutboxDiagnostic {
  const statusValue = String(row?.status || '').toLowerCase();
  const errorText = String(row?.last_error || '');
  const errorUpper = errorText.toUpperCase();
  const retries = Number(row?.retries || 0);

  if (statusValue === 'pending') {
    return {
      reason: 'Queued for sync',
      retryable: true,
      nextAttemptHint: 'Will attempt automatically in the next sync cycle (about every 5s).',
    };
  }

  if (statusValue === 'sent') {
    return {
      reason: 'Synced',
      retryable: false,
      nextAttemptHint: 'No action needed.',
    };
  }

  if (statusValue === 'conflict') {
    return {
      reason: 'Conflict with cloud version',
      retryable: false,
      nextAttemptHint: 'Resolve conflict in Sync tools (accept server or force client).',
    };
  }

  // error status classification
  if (errorUpper.includes('AUTH_REQUIRED') || errorUpper.includes('HTTP 401') || errorUpper.includes('HTTP 403')) {
    return {
      reason: 'Authentication required',
      retryable: false,
      nextAttemptHint: 'Sign in again; item will auto-retry after auth is restored.',
    };
  }

  if (errorUpper.includes('QUOTA_EXCEEDED') || errorUpper.includes('FREE TIER') || errorUpper.includes('HTTP 402')) {
    return {
      reason: 'Quota exceeded',
      retryable: false,
      nextAttemptHint: 'Upgrade quota/plan or reduce usage, then retry manually.',
    };
  }

  if (errorUpper.includes('RATE LIMIT') || errorUpper.includes('HTTP 429')) {
    return {
      reason: 'Rate limited',
      retryable: true,
      nextAttemptHint: 'Will auto-retry with backoff; manual retry is also available.',
    };
  }

  if (errorUpper.includes('SYNC_NOT_ACCEPTED_BY_SERVER')) {
    return {
      reason: 'Server did not accept write',
      retryable: true,
      nextAttemptHint: 'Will auto-retry; verify related sample/slide/frame exists in cloud.',
    };
  }

  if (errorUpper.includes('CANCELLED BY USER')) {
    return {
      reason: 'Cancelled by user',
      retryable: false,
      nextAttemptHint: 'Retry manually if you want to re-send this item.',
    };
  }

  const httpMatch = errorUpper.match(/HTTP\s+(\d{3})/);
  if (httpMatch) {
    const code = Number(httpMatch[1]);
    const retryable = code >= 500 || code === 408;
    return {
      reason: retryable ? `Transient server error (${code})` : `Request failed (${code})`,
      retryable,
      nextAttemptHint: retryable
        ? 'Will auto-retry; check network/backend availability.'
        : 'Review error details and retry manually after fixing input/permissions.',
    };
  }

  const retryable = retries < 8;
  return {
    reason: errorText ? 'Sync failed' : 'Unknown sync error',
    retryable,
    nextAttemptHint: retryable
      ? 'Will auto-retry shortly; you can also retry manually.'
      : 'Retry limit reached; investigate and retry manually when fixed.',
  };
}
