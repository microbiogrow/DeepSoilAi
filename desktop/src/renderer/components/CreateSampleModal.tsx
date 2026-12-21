import React, { useCallback, useEffect, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';

interface CreateSampleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSampleCreated: (newSample: any) => void;
}

const CreateSampleModal: React.FC<CreateSampleModalProps> = ({ isOpen, onClose, onSampleCreated }) => {
  const { theme } = useTheme();
  const [userId, setUserId] = useState<string | null>(null);
  const [newSample, setNewSample] = useState({
    name: '',
    description: '',
    location: '',
    collection_date: new Date().toISOString().split('T')[0],
    sample_type: 'soil' as const,
    planned: false
  });
  const [error, setError] = useState<string | null>(null);
  const [gps, setGps] = useState<{
    latitude: number;
    longitude: number;
    accuracyM?: number;
    altitudeM?: number;
    capturedAt: string;
    device?: string;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isCapturingGps, setIsCapturingGps] = useState(false);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [collectorMode, setCollectorMode] = useState<'owner' | 'external'>('owner');
  const [collectorName, setCollectorName] = useState('');
  const [savePending, setSavePending] = useState(false);

  const manualLatNum = Number(manualLat);
  const manualLngNum = Number(manualLng);
  const hasValidManual =
    manualLat.trim() !== '' &&
    manualLng.trim() !== '' &&
    Number.isFinite(manualLatNum) &&
    Number.isFinite(manualLngNum) &&
    manualLatNum >= -90 &&
    manualLatNum <= 90 &&
    manualLngNum >= -180 &&
    manualLngNum <= 180;

  const effectiveLocation = hasValidManual
    ? {
        latitude: manualLatNum,
        longitude: manualLngNum,
        accuracyM: undefined as number | undefined,
        altitudeM: undefined as number | undefined,
        capturedAt: new Date().toISOString(),
        device: navigator.userAgent,
        source: 'manual_entry' as const,
      }
    : gps
      ? {
          latitude: gps.latitude,
          longitude: gps.longitude,
          accuracyM: gps.accuracyM,
          altitudeM: gps.altitudeM,
          capturedAt: gps.capturedAt,
          device: gps.device,
          source: 'device_gps' as const,
        }
      : null;

  // Resolve real user ID
  useEffect(() => {
    (async () => {
      try {
        const result = await window.electronAPI.getAuthUserId();
        if (result?.userId) setUserId(result.userId);
      } catch { /* fallback */ }
    })();
  }, []);

  // Auto-capture the laptop/device location when the modal opens.
  const captureGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError(
        'This device does not expose location. Enter coordinates manually or save the sample as pending.'
      );
      return;
    }
    setIsCapturingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyM: position.coords.accuracy || undefined,
          altitudeM: position.coords.altitude ?? undefined,
          capturedAt: new Date().toISOString(),
          device: navigator.userAgent,
        });
        setIsCapturingGps(false);
        console.info('[gps] desktop success', {
          accuracyM: position.coords.accuracy,
        });
      },
      (err) => {
        console.warn('[gps] desktop capture failed', {
          code: err.code,
          message: err.message,
        });
        setGpsError(
          err.code === 1
            ? 'Location access is blocked. Turn on Location Services for MBG GrowLab in System Settings, then retry — or enter coordinates manually.'
            : err.code === 3
              ? 'GPS timed out. Move to an open area and retry, or enter coordinates manually.'
              : 'Could not get a location fix. Retry, enter coordinates manually, or save as pending.'
        );
        setIsCapturingGps(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }, []);

  const openLocationSettings = useCallback(async () => {
    const ua = navigator.userAgent.toLowerCase();
    const url = ua.includes('mac')
      ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices'
      : ua.includes('win')
        ? 'ms-settings:privacy-location'
        : '';
    if (!url) return;
    try {
      await window.electronAPI.openExternalUrl(url);
    } catch (err) {
      console.warn('[gps] failed to open location settings', err);
    }
  }, []);

  useEffect(() => {
    captureGps();
  }, [captureGps]);

  // Retry when the user returns from System Settings.
  useEffect(() => {
    const onFocus = () => {
      if (!gps && !hasValidManual) {
        captureGps();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [captureGps, gps, hasValidManual]);

  const createSample = async () => {
    try {
      setError(null);
      if (!userId) {
        setError('Waiting for cloud identity — enter an API key in Settings, then retry.');
        return;
      }
      if (!effectiveLocation && !savePending) {
        setError('A collection location is required. Capture GPS or enter coordinates manually.');
        return;
      }
      if (collectorMode === 'external' && !collectorName.trim()) {
        setError('Enter the collector name.');
        return;
      }
      const sampleData = {
        user_id: userId,
        name: newSample.name,
        description: newSample.description || undefined,
        location: newSample.location || undefined,
        collection_date: newSample.collection_date,
        sample_type: newSample.sample_type,
        status: newSample.planned ? 'planned' : 'collected',
        latitude: effectiveLocation?.latitude,
        longitude: effectiveLocation?.longitude,
        gps_accuracy_m: effectiveLocation?.accuracyM,
        gps_altitude_m: effectiveLocation?.altitudeM,
        gps_captured_at: effectiveLocation?.capturedAt,
        gps_capture_source: effectiveLocation?.source,
        gps_capture_device: effectiveLocation?.device,
        location_status: effectiveLocation ? 'verified' : 'pending',
        collected_by_kind: collectorMode === 'owner' ? 'owner' : 'external_name',
        collected_by_name: collectorMode === 'external' ? collectorName.trim() : undefined,
      };
      const createdSample = await window.electronAPI.createSample(sampleData);
      onSampleCreated(createdSample);
      onClose();
    } catch (err) {
      setError('Failed to create sample');
      console.error('Error creating sample:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div 
        className="bg-white rounded-lg p-6 w-full max-w-md mx-4"
        style={{ backgroundColor: theme.colors.surface.primary }}
      >
        <h2 className="text-xl font-semibold mb-4" style={{ color: theme.colors.text.primary }}>
          Add New Sample
        </h2>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
            <strong className="font-bold">Error:</strong>
            <span className="block sm:inline"> {error}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Sample Name *
            </label>
            <input
              type="text"
              value={newSample.name}
              onChange={(e) => setNewSample(prev => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
              placeholder="Enter sample name"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Description
            </label>
            <textarea
              value={newSample.description}
              onChange={(e) => setNewSample(prev => ({ ...prev, description: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
              placeholder="Sample description"
              rows={3}
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Location
            </label>
            <input
              type="text"
              value={newSample.location}
              onChange={(e) => setNewSample(prev => ({ ...prev, location: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
              placeholder="Collection location"
            />
          </div>

          <div
            className="rounded-lg border p-3 text-sm space-y-2"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <span className="font-medium" style={{ color: theme.colors.text.primary }}>
                  Collection GPS *
                </span>
                <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                  Device GPS or manual coordinates. Required unless saved as pending.
                </p>
              </div>
              <button
                type="button"
                onClick={captureGps}
                disabled={isCapturingGps}
                className="px-2 py-1 rounded border text-xs"
                style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
              >
                {isCapturingGps ? 'Capturing…' : gps ? 'Recapture' : 'Retry location'}
              </button>
              {gpsError && (
                <button
                  type="button"
                  onClick={openLocationSettings}
                  className="px-2 py-1 rounded border text-xs"
                  style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
                >
                  Open settings
                </button>
              )}
            </div>
            {gps ? (
              <div className="space-y-1">
                <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                  Device: {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}
                  {typeof gps.accuracyM === 'number' && ` · accuracy ${gps.accuracyM.toFixed(1)} m`}
                </p>
                {typeof gps.accuracyM === 'number' && gps.accuracyM > 30 && (
                  <p className="text-xs" style={{ color: '#b45309' }}>
                    Weak GPS accuracy. Move outdoors or wait for a better fix.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs" style={{ color: '#b91c1c' }}>
                  {gpsError || 'Waiting for GPS…'}
                </p>
                <p className="text-[10px]" style={{ color: theme.colors.text.secondary }}>
                  macOS: System Settings → Privacy &amp; Security → Location Services.
                  Windows: Settings → Privacy &amp; security → Location.
                </p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input
                inputMode="decimal"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder="Latitude (manual)"
                className="w-full px-2 py-1 border rounded text-xs"
                style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
              <input
                inputMode="decimal"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                placeholder="Longitude (manual)"
                className="w-full px-2 py-1 border rounded text-xs"
                style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
            </div>
            {hasValidManual && (
              <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                Manual coordinates will be used.
              </p>
            )}
            <label className="flex items-center gap-2 text-xs" style={{ color: theme.colors.text.secondary }}>
              <input type="checkbox" checked={savePending} onChange={(e) => setSavePending(e.target.checked)} />
              Save with location pending (offline / GPS unavailable)
            </label>
          </div>

          <div
            className="rounded-lg border p-3 text-sm space-y-2"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
          >
            <span className="font-medium" style={{ color: theme.colors.text.primary }}>
              Collected by
            </span>
            <select
              value={collectorMode}
              onChange={(e) => setCollectorMode(e.target.value as 'owner' | 'external')}
              className="w-full px-2 py-1 border rounded text-xs"
              style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
            >
              <option value="owner">Owner (you)</option>
              <option value="external">Someone else (name only)</option>
            </select>
            {collectorMode === 'external' && (
              <input
                value={collectorName}
                onChange={(e) => setCollectorName(e.target.value)}
                placeholder="Collector's name"
                className="w-full px-2 py-1 border rounded text-xs"
                style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              />
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Sample Type *
            </label>
            <select
              value={newSample.sample_type}
              onChange={(e) => setNewSample(prev => ({ ...prev, sample_type: e.target.value as any }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
            >
              <option value="soil">Soil Sample</option>
              <option value="compost_pile">Compost Pile</option>
              <option value="compost_tea_extract">Compost Tea Extract</option>
              <option value="compost_tea_brew">Compost Tea Brew</option>
              <option value="vermicast">Vermicast</option>
              <option value="other">Other</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium mb-1" style={{ color: theme.colors.text.primary }}>
              Collection Date *
            </label>
            <input
              type="date"
              value={newSample.collection_date}
              onChange={(e) => setNewSample(prev => ({ ...prev, collection_date: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              style={{ 
                backgroundColor: theme.colors.surface.secondary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary
              }}
            />
          </div>

          <div className="flex items-center space-x-2">
            <input
              id="planned-toggle"
              type="checkbox"
              checked={newSample.planned}
              onChange={(e) => setNewSample(prev => ({ ...prev, planned: e.target.checked }))}
              className="h-4 w-4"
            />
            <label htmlFor="planned-toggle" className="text-sm" style={{ color: theme.colors.text.primary }}>
              Plan sample only (no collection yet)
            </label>
          </div>
        </div>
        
        <div className="flex justify-end space-x-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Cancel
          </button>
          <button
            onClick={createSample}
            disabled={!newSample.name.trim()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Create Sample
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateSampleModal;