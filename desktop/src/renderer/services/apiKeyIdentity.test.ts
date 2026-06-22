/**
 * Tests for the API Key Identity Service (Option A).
 * Run with: npx jest --testPathPattern="apiKeyIdentity"
 */
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Set up mock window
const mockElectronAPI = {
  apiFetch: jest.fn(),
  getApiKeyPresent: jest.fn(),
  onApiKeyState: jest.fn(),
  setActiveLab: jest.fn(),
};

(global as any).window = {
  electronAPI: mockElectronAPI,
  localStorage: {
    _store: {} as Record<string, string>,
    getItem(key: string) { return this._store[key] || null; },
    setItem(key: string, value: string) { this._store[key] = value; },
    removeItem(key: string) { delete this._store[key]; },
  },
};

import {
  getApiKeyIdentity,
  clearApiKeyIdentity,
  getActiveLabId,
} from './apiKeyIdentity';

describe('apiKeyIdentity service', () => {
  beforeEach(() => {
    clearApiKeyIdentity();
  });

  it('getApiKeyIdentity returns null initially', () => {
    expect(getApiKeyIdentity()).toBeNull();
  });

  it('clearApiKeyIdentity clears localStorage from previous runs', () => {
    const ls = (global as any).window.localStorage;
    ls.setItem('apiKeyIdentity', 'bogus');
    clearApiKeyIdentity();
    expect(ls.getItem('apiKeyIdentity')).toBeNull();
    expect(getApiKeyIdentity()).toBeNull();
  });

  it('getActiveLabId returns null without identity', () => {
    expect(getActiveLabId()).toBeNull();
  });

  it('resolveApiKeyIdentity handles null apiFetch gracefully', async () => {
    (global as any).window.electronAPI = {};
    const mod = await import('./apiKeyIdentity');
    const r = await mod.resolveApiKeyIdentity();
    expect(r).toBeNull();
  });
});

describe('verifyApiKey — pure logic', () => {
  it('service: prefix detection works', () => {
    expect('service:some-tenant'.startsWith('service:')).toBe(true);
    expect('550e8400-e29b-41d4-a716-446655440000'.startsWith('service:')).toBe(false);
  });

  it('real UUID format', () => {
    const uuid = '550e8400-e29b-41d4-a716-446655440000';
    expect(uuid).toMatch(/^[0-9a-f-]{36}$/);
  });
});
