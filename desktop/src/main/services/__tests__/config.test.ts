/**
 * Regression tests for API URL construction.
 *
 * The desktop renderer historically mixed three path conventions
 * (`/labs/...`, `/api/keys/...`, `/api/v1/sync/...`) while the configured
 * base could be either `https://host` or `https://host/api/v1`. These tests
 * pin the mapping so the two mount styles can never drift again.
 */
jest.mock('electron', () => ({
  app: {
    getPath: jest.fn(() => '/tmp/dsai-test'),
    getAppPath: jest.fn(() => '/tmp/dsai-test'),
  },
  BrowserWindow: class {},
  session: {},
}));

describe('buildApiUrl', () => {
  const ORIGINAL_ENV = process.env.API_BASE;

  async function loadConfig(apiBase: string) {
    process.env.API_BASE = apiBase;
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('../../config') as typeof import('../../config');
  }

  afterEach(() => {
    if (ORIGINAL_ENV === undefined) delete process.env.API_BASE;
    else process.env.API_BASE = ORIGINAL_ENV;
    jest.resetModules();
  });

  describe('when the base includes /api/v1', () => {
    it('keeps versioned routes as-is', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test/api/v1');
      expect(buildApiUrl('/api/v1/storage/presigned-upload')).toBe(
        'https://api.example.test/api/v1/storage/presigned-upload'
      );
      expect(buildApiUrl('/sync/delta')).toBe('https://api.example.test/api/v1/sync/delta');
      expect(buildApiUrl('/storage/upload')).toBe('https://api.example.test/api/v1/storage/upload');
      expect(buildApiUrl('/monitor/events')).toBe('https://api.example.test/api/v1/monitor/events');
    });

    it('keeps non-versioned routes on the host root', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test/api/v1');
      expect(buildApiUrl('/api/labs/mine')).toBe('https://api.example.test/api/labs/mine');
      expect(buildApiUrl('/api/keys/whoami')).toBe('https://api.example.test/api/keys/whoami');
    });

    it('does not double-prefix a versioned path', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test/api/v1');
      expect(buildApiUrl('/api/v1/sync/delta')).toBe('https://api.example.test/api/v1/sync/delta');
    });
  });

  describe('when the base is a bare origin', () => {
    it('promotes bare paths to /api/v1', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test');
      expect(buildApiUrl('/sync/delta')).toBe('https://api.example.test/api/v1/sync/delta');
      expect(buildApiUrl('/labs/abc/sample-queue')).toBe(
        'https://api.example.test/api/v1/labs/abc/sample-queue'
      );
    });

    it('keeps /api routes unversioned', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test');
      expect(buildApiUrl('/api/labs/mine')).toBe('https://api.example.test/api/labs/mine');
    });

    it('leaves absolute URLs untouched', async () => {
      const { buildApiUrl } = await loadConfig('https://api.example.test');
      expect(buildApiUrl('https://other.test/x')).toBe('https://other.test/x');
    });
  });

  describe('isAllowedApiUrl', () => {
    it('accepts the configured origin and rejects others', async () => {
      const { isAllowedApiUrl } = await loadConfig('https://api.example.test/api/v1');
      expect(isAllowedApiUrl('https://api.example.test/api/labs/mine')).toBe(true);
      expect(isAllowedApiUrl('https://evil.test/api/labs/mine')).toBe(false);
      expect(isAllowedApiUrl('not a url')).toBe(false);
    });
  });
});
