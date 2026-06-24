import React from 'react';

interface SlideSettingsState {
  totalMagnification?: string;
  objective?: string;
  cameraResolution?: string;
  notes?: string;
}

/**
 * Hook: useSlideSettings
 * Manages per-slide microscope calibration defaults (objective, magnification,
 * camera resolution, notes). Persists via IPC to the backend database.
 */
export function useSlideSettings(selectedSlide: any | null) {
  const [slideSettings, setSlideSettings] = React.useState<SlideSettingsState | null>(null);
  const [persistObjectiveUntilNextCapture, setPersistObjectiveUntilNextCapture] = React.useState(false);

  const parseTotalMagnitude = (value?: string): number | undefined => {
    if (!value) return undefined;
    const parsed = parseInt(String(value).replace(/[^0-9]/g, ''), 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  };

  const normalizeSlideSettings = (defaults: any): SlideSettingsState | null => {
    if (!defaults) return null;
    return {
      totalMagnification: typeof defaults.total_mag === 'number' ? String(defaults.total_mag) : undefined,
      objective: defaults.objective ? String(defaults.objective).replace(/x/i, '×') : undefined,
      cameraResolution: defaults.camera_resolution ? String(defaults.camera_resolution) : undefined,
      notes: defaults.notes ? String(defaults.notes) : undefined,
    };
  };

  const loadSlideSettings = React.useCallback(async (slideId?: string) => {
    if (!slideId) {
      setSlideSettings(null);
      return;
    }
    try {
      const defaults = await window.electronAPI.getSlideDefaults(slideId);
      setSlideSettings(normalizeSlideSettings(defaults));
    } catch (err) {
      console.warn('Failed to load slide defaults:', err);
      setSlideSettings(null);
    }
  }, []);

  const saveSlideSettings = React.useCallback((next: any) => {
    setSlideSettings(next);
    if (!selectedSlide?.id) return;
    window.electronAPI.upsertSlideDefaults(selectedSlide.id, {
      objective: next?.objective,
      total_mag: parseTotalMagnitude(next?.totalMagnification),
      camera_resolution: next?.cameraResolution,
      notes: next?.notes,
    }).catch((err: unknown) => {
      console.warn('Failed to persist slide defaults:', err);
    });
  }, [selectedSlide?.id]);

  const maybeRevertMagnificationAfterCapture = React.useCallback(() => {
    try {
      if (!persistObjectiveUntilNextCapture) {
        const next = { ...(slideSettings || {}), totalMagnification: '400', objective: '40×' };
        saveSlideSettings(next);
      }
    } catch (_) {}
    setPersistObjectiveUntilNextCapture(false);
  }, [persistObjectiveUntilNextCapture, slideSettings, saveSlideSettings]);

  // Load slide-level microscope defaults from backend when slide changes
  React.useEffect(() => {
    const applySlideDefaults = async () => {
      if (!selectedSlide?.id) return;
      await loadSlideSettings(selectedSlide.id);
    };
    applySlideDefaults();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlide?.id]);

  return {
    slideSettings,
    setSlideSettings,
    persistObjectiveUntilNextCapture,
    setPersistObjectiveUntilNextCapture,
    loadSlideSettings,
    saveSlideSettings,
    maybeRevertMagnificationAfterCapture,
    parseTotalMagnitude,
    normalizeSlideSettings,
  };
}
