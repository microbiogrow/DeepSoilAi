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
      const parsedUrl = new URL(navigationUrl);
      // Only allow navigation to local files
      if (parsedUrl.origin !== 'file://') {
        event.preventDefault();
      }
    });
  });
}
