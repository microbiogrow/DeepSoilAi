/**
 * Content Security Policy setup for the Electron desktop app.
 *
 * Injects CSP headers on all responses to allow loading local media
 * files via the `media://` custom protocol.
 */
import { app, session } from 'electron';
import { resolveApiBase } from './config.js';

export function setupContentSecurityPolicy(): void {
  const userDataPath = app.getPath('userData');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string[]> = {
      ...details.responseHeaders,
      'Content-Security-Policy': [
        `default-src 'self'; script-src 'self' 'unsafe-inline' https://js.stripe.com https://m.stripe.network blob:; worker-src blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: media: https://*.stripe.com; media-src 'self' blob: media:; frame-src https://js.stripe.com https://hooks.stripe.com https://m.stripe.network; ` +
          `connect-src 'self' http://localhost:5173 http://localhost:8000 http://localhost:8800 https://www.deepsoil.ai https://api.deepsoil.ai https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://r.stripe.com https://m.stripe.com https://m.stripe.network https: ws: wss:;`,
      ],
    };
    // Dev CORS relaxor only for our API host
    if (process.env.NODE_ENV === 'development') {
      try {
        const reqUrl = new URL(details.url);
        const apiBase = resolveApiBase();
        const apiHost = new URL(apiBase).hostname;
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
