import {
  computeUploadBackoffMs,
  isUploadEligible,
  nextUploadAttemptAt,
  MEDIA_UPLOAD_BASE_DELAY_MS,
  MEDIA_UPLOAD_MAX_DELAY_MS,
  MEDIA_UPLOAD_MAX_RETRIES,
} from '../upload-policy';

describe('media upload retry policy', () => {
  it('backs off exponentially and caps at 30 minutes', () => {
    expect(computeUploadBackoffMs(0)).toBe(MEDIA_UPLOAD_BASE_DELAY_MS);
    expect(computeUploadBackoffMs(1)).toBe(MEDIA_UPLOAD_BASE_DELAY_MS * 2);
    expect(computeUploadBackoffMs(2)).toBe(MEDIA_UPLOAD_BASE_DELAY_MS * 4);
    expect(computeUploadBackoffMs(10)).toBe(MEDIA_UPLOAD_MAX_DELAY_MS);
    expect(computeUploadBackoffMs(-5)).toBe(MEDIA_UPLOAD_BASE_DELAY_MS);
  });

  it('computes the next attempt timestamp', () => {
    const now = Date.parse('2026-12-09T12:00:00.000Z');
    expect(nextUploadAttemptAt(0, now)).toBe('2026-12-09T12:00:30.000Z');
    expect(nextUploadAttemptAt(1, now)).toBe('2026-12-09T12:01:00.000Z');
  });

  it('only claims pending/failed rows under the retry cap and past backoff', () => {
    const now = Date.parse('2026-12-09T12:00:00.000Z');

    expect(isUploadEligible({ status: 'pending', retry_count: 0 }, now)).toBe(true);
    expect(isUploadEligible({ status: 'failed', retry_count: 2 }, now)).toBe(true);
    expect(isUploadEligible({ status: 'synced', retry_count: 0 }, now)).toBe(false);
    expect(isUploadEligible({ status: 'uploading', retry_count: 0 }, now)).toBe(false);
    expect(isUploadEligible({ status: 'pending', retry_count: MEDIA_UPLOAD_MAX_RETRIES }, now)).toBe(false);
    expect(
      isUploadEligible(
        { status: 'pending', retry_count: 1, next_attempt_at: '2026-12-09T12:05:00.000Z' },
        now,
      ),
    ).toBe(false);
    expect(
      isUploadEligible(
        { status: 'pending', retry_count: 1, next_attempt_at: '2026-12-09T11:59:00.000Z' },
        now,
      ),
    ).toBe(true);
  });
});
