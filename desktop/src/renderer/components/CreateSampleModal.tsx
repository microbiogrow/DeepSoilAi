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
      setGpsError('Geolocation is unavailable. Enter coordinates manually.');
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
      },
      (err) => {
        setGpsError(
          err.message ||
            'No GPS fix. Add GOOGLE_API_KEY to .env.local or enter coordinates manually.'
        );
        setIsCapturingGps(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    captureGps();
  }, [captureGps]);

  const createSample = async () => {
    try {
      setError(null);
      if (!userId) {
        setError('Waiting for cloud identity — enter an API key in Settings, then retry.');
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
        latitude: gps?.latitude,
        longitude: gps?.longitude,
        gps_accuracy_m: gps?.accuracyM,
        gps_altitude_m: gps?.altitudeM,
        gps_captured_at: gps?.capturedAt,
        gps_capture_source: gps ? 'device_gps' : 'manual_entry',
        gps_capture_device: gps?.device,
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
            className="rounded-lg border p-3 text-sm"
            style={{ borderColor: theme.colors.border.primary, backgroundColor: theme.colors.surface.secondary }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium" style={{ color: theme.colors.text.primary }}>
                Collection GPS
              </span>
              <button
                type="button"
                onClick={captureGps}
                disabled={isCapturingGps}
                className="px-2 py-1 rounded border text-xs"
                style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
              >
                {isCapturingGps ? 'Capturing…' : 'Recapture'}
              </button>
            </div>
            {gps ? (
              <p className="mt-2 text-xs" style={{ color: theme.colors.text.secondary }}>
                {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}
                {typeof gps.accuracyM === 'number' && ` · accuracy ${gps.accuracyM.toFixed(1)} m`}
              </p>
            ) : (
              <p className="mt-2 text-xs" style={{ color: '#b91c1c' }}>
                {gpsError || 'Waiting for GPS…'}
              </p>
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