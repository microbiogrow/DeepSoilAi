/**
 * Security features for the Electron desktop app.
 *
 * Currently restricts navigation to external URLs and prevents
 * the renderer from navigating away from local content.
 */
import { app } from 'electron';

export function setupSecurity(): void {
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-navigate', (event, navigationUrl) => {
      try {
        const parsedUrl = new URL(navigationUrl);
        const isLocal = parsedUrl.protocol === 'file:' || parsedUrl.protocol === 'media:';
        const isDevLocalhost =
          process.env.NODE_ENV === 'development' &&
          parsedUrl.protocol === 'http:' &&
          (parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1');

        if (!isLocal && !isDevLocalhost) {
          event.preventDefault();
        }
      } catch {
        event.preventDefault();
      }
    });

    contents.setWindowOpenHandler(({ url }) => {
      try {
        const parsedUrl = new URL(url);
        if (parsedUrl.protocol === 'file:' || parsedUrl.protocol === 'media:') {
          return { action: 'allow' };
        }
      } catch {
        // fall through to deny
      }
      return { action: 'deny' };
    });
  });
}
