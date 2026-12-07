/**
 * Tests for the safeStorage-backed secret store that replaced keytar.
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

jest.mock('electron', () => ({
  app: { getPath: () => mockUserDataDir },
  safeStorage: {
    isEncryptionAvailable: () => true,
    // Deterministic "encryption" for the test: reverse the string.
    encryptString: (value: string) => Buffer.from(value.split('').reverse().join(''), 'utf8'),
    decryptString: (buf: Buffer) => buf.toString('utf8').split('').reverse().join(''),
  },
}));

let mockUserDataDir: string;

function loadStore() {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('../secure-store') as typeof import('../secure-store');
}

describe('secure-store', () => {
  beforeAll(() => {
    mockUserDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsai-secure-store-'));
  });

  afterAll(() => {
    fs.rmSync(mockUserDataDir, { recursive: true, force: true });
  });

  it('round-trips a secret', () => {
    const store = loadStore();
    store.setSecret('api-key', 'dsa_k_live_abc123');
    expect(store.getSecret('api-key')).toBe('dsa_k_live_abc123');
  });

  it('does not write plaintext to disk', () => {
    const store = loadStore();
    store.setSecret('api-key', 'super-secret-value');
    const raw = fs.readFileSync(path.join(mockUserDataDir, 'secure-store.json'), 'utf8');
    expect(raw).not.toContain('super-secret-value');
    expect(JSON.parse(raw).entries['api-key'].enc).toBeTruthy();
  });

  it('deletes one account', () => {
    const store = loadStore();
    store.setSecret('a@example.com', 'pw');
    expect(store.deleteSecret('a@example.com')).toBe(true);
    expect(store.getSecret('a@example.com')).toBeNull();
    expect(store.deleteSecret('a@example.com')).toBe(false);
  });

  it('finds an email account and keeps the api key when clearing credentials', () => {
    const store = loadStore();
    store.setSecret('api-key', 'keep-me');
    store.setSecret('b@example.com', 'pw2');
    expect(store.findAccount((a) => a.includes('@'))).toBe('b@example.com');

    store.deleteAllExcept(['api-key']);
    expect(store.getSecret('b@example.com')).toBeNull();
    expect(store.getSecret('api-key')).toBe('keep-me');
  });

  it('returns null for unknown accounts', () => {
    const store = loadStore();
    expect(store.getSecret('nope@example.com')).toBeNull();
  });
});
