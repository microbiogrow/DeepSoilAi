/**
 * Content Security Policy setup for the Electron desktop app.
 *
 * Injects CSP headers on all responses to allow loading local media
 * files via the `media://` custom protocol.
 *
 * `connect-src` is an explicit allowlist. It previously contained `https:`,
 * `ws:` and `wss:` which allowed the renderer to reach *any* host — a ready
 * exfiltration channel for an XSS given the privileged preload bridge.
 */
import { app, session } from 'electron';
import { resolveApiOrigin } from './config.js';

function buildConnectSrc(): string {
  const sources = new Set<string>([
    "'self'",
    'https://api.deepsoil.ai',
    'https://www.deepsoil.ai',
    'https://*.supabase.co',
    'wss://*.supabase.co',
    'https://api.stripe.com',
    'https://r.stripe.com',
    'https://m.stripe.com',
    'https://m.stripe.network',
  ]);

  // Honour a custom API host configured via .env.local / environment.
  try {
    const apiOrigin = resolveApiOrigin();
    if (apiOrigin.startsWith('http')) sources.add(apiOrigin);
  } catch {
    /* keep defaults */
  }

  if (process.env.NODE_ENV === 'development') {
    sources.add('http://localhost:5173');
    sources.add('http://127.0.0.1:5173');
    sources.add('http://localhost:8000');
    sources.add('http://localhost:8800');
    // Vite HMR websocket
    sources.add('ws://localhost:5173');
    sources.add('ws://127.0.0.1:5173');
  }

  return [...sources].join(' ');
}

export function buildCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://js.stripe.com https://m.stripe.network blob:",
    'worker-src blob:',
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: media: https://*.stripe.com https://*.supabase.co",
    "media-src 'self' blob: media:",
    'frame-src https://js.stripe.com https://hooks.stripe.com https://m.stripe.network',
    `connect-src ${buildConnectSrc()}`,
  ].join('; ');
}

export function setupContentSecurityPolicy(): void {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string[]> = {
      ...details.responseHeaders,
      'Content-Security-Policy': [buildCsp()],
    };
    // Dev CORS relaxor only for our API host
    if (process.env.NODE_ENV === 'development') {
      try {
        const reqUrl = new URL(details.url);
        const apiHost = new URL(resolveApiOrigin()).hostname;
        const allowedHosts = new Set([apiHost, 'localhost', '127.0.0.1', 'api.deepsoil.ai', 'www.deepsoil.ai']);
        if (allowedHosts.has(reqUrl.hostname)) {
          headers['Access-Control-Allow-Origin'] = ['http://localhost:5173'];
          headers['Access-Control-Allow-Headers'] = ['Content-Type, Authorization'];
          headers['Access-Control-Allow-Methods'] = ['GET,POST,DELETE,OPTIONS'];
        }
      } catch { /* best-effort */ }
    }
    callback({ responseHeaders: headers });
  });
}
