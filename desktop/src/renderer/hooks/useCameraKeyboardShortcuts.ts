import { useEffect } from 'react';

interface ShortcutHandlers {
  moveToNextFrame: () => void;
  captureCurrentFrame: () => Promise<boolean | undefined>;
  captureVideo: (duration?: number) => Promise<any | null>;
  isPreviewActive: boolean;
}

/**
 * Hook: useCameraKeyboardShortcuts
 * Registers N/C/V keyboard shortcuts for camera navigation and capture.
 * Shortcuts are suppressed when typing in input/textarea elements.
 */
export function useCameraKeyboardShortcuts({
  moveToNextFrame,
  captureCurrentFrame,
  captureVideo,
  isPreviewActive,
}: ShortcutHandlers) {
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Prevent shortcuts when typing in input fields
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      // N key for Next Frame
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        if (isPreviewActive) {
          moveToNextFrame();
        }
      }

      // C key for Capture
      if (event.key === 'c' || event.key === 'C') {
        event.preventDefault();
        if (isPreviewActive) {
          captureCurrentFrame();
        }
      }

      // V key for quick 5s Video
      if (event.key === 'v' || event.key === 'V') {
        event.preventDefault();
        if (isPreviewActive) {
          captureVideo(5);
        }
      }
    };

    document.addEventListener('keydown', handleKeyPress);
    return () => {
      document.removeEventListener('keydown', handleKeyPress);
    };
  }, [isPreviewActive, moveToNextFrame, captureCurrentFrame, captureVideo]);
}
