import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { OrganismAnnotation } from '../../shared/types/metadata';
import { BIOLUMINESCENCE_COLORS, getOrganismColor } from '../utils/bioColors';

interface Props {
  mediaId?: string;
  compact?: boolean;
}

type CloudSyncInfo = {
  ok: boolean;
  queued?: boolean;
  skipped?: boolean;
  count: number;
  error?: string;
};

const OrganismAnnotationsPanel: React.FC<Props> = ({ mediaId, compact = false }) => {
  const { theme } = useTheme();
  const [local, setLocal] = React.useState<OrganismAnnotation[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);

  const mapRows = React.useCallback(
    (rows: any[]): OrganismAnnotation[] =>
      (rows || []).map((r: any) => ({
        id: r.id,
        mediaId: r.media_id,
        taxonId: r.taxon_id,
        name: r.name,
        confidence: r.confidence ?? undefined,
        tags: r.tags || [],
      })),
    [],
  );

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!mediaId) {
        setLocal([]);
        return;
      }
      try {
        setLoading(true);
        const rows = await window.electronAPI.getOrganismsForMedia(mediaId);
        if (!cancelled) {
          setLocal(mapRows(rows));
          setDirty(false);
        }
      } catch (err) {
        console.warn('Failed to load annotations:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [mediaId, mapRows]);

  const add = () => {
    setLocal((prev) => [
      ...prev,
      {
        id: `org-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
        taxonId: '',
        name: '',
        confidence: 0.9,
        tags: [],
      },
    ]);
    setDirty(true);
  };

  const update = (idx: number, patch: Partial<OrganismAnnotation>) => {
    setLocal((prev) => prev.map((o, i) => (i === idx ? { ...o, ...patch } : o)));
    setDirty(true);
  };

  const remove = (idx: number) => {
    setLocal((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  };

  const saveAll = async () => {
    if (!mediaId) return;
    try {
      setLoading(true);
      const result = await window.electronAPI.saveOrganismAnnotations(
        mediaId,
        local.map((o) => ({
          id: o.id,
          taxonId: o.taxonId,
          name: o.name,
          confidence: o.confidence,
          tags: o.tags || [],
        })),
      );

      if (result?.annotations) setLocal(mapRows(result.annotations));
      setDirty(false);

      const sync: CloudSyncInfo | undefined = result?.sync;
      if (sync?.queued) {
        setStatus('✅ Saved locally — will sync after media upload');
      } else if (sync?.ok && (sync.count ?? 0) > 0) {
        setStatus(`✅ Saved and synced ${sync.count} label(s) to cloud`);
      } else if (sync?.skipped) {
        setStatus('✅ Saved locally (no organism tags)');
      } else if (sync && !sync.ok) {
        setStatus('✅ Saved locally — cloud sync will retry');
      } else {
        setStatus('✅ Saved annotations');
      }
      setTimeout(() => setStatus(null), 3000);
    } catch (err) {
      console.warn('Failed to save annotations:', err);
      setStatus('❌ Save failed');
      setTimeout(() => setStatus(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  const retrySync = async () => {
    if (!mediaId) return;
    try {
      setLoading(true);
      const sync = await window.electronAPI.syncMediaLabels(mediaId);
      if (sync?.queued) setStatus('Media not uploaded yet — will retry automatically');
      else if (sync?.ok) setStatus('✅ Labels synced to cloud');
      else setStatus('⚠️ Sync failed — will retry');
      setTimeout(() => setStatus(null), 3000);
    } catch {
      setStatus('⚠️ Sync failed');
      setTimeout(() => setStatus(null), 3000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-2 space-y-3" style={{ color: theme.colors.text.primary }}>
      <div className="flex items-center justify-between">
        <h3 className={`font-semibold flex items-center gap-2 ${compact ? 'text-xs' : ''}`}>
          <span aria-hidden="true">🧬</span>
          <span>Organism Annotations</span>
          {dirty && <span className="text-[10px] opacity-70">(unsaved)</span>}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            className={`rounded font-medium ${compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 text-sm'}`}
            style={{
              backgroundColor: BIOLUMINESCENCE_COLORS.cyan,
              color: '#0f172a',
              boxShadow: '0 0 8px rgba(93, 242, 255, 0.35)',
            }}
            onClick={add}
            disabled={loading || !mediaId}
          >
            Add
          </button>
          <button
            className={`rounded font-medium ${compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 text-sm'}`}
            style={{
              backgroundColor: BIOLUMINESCENCE_COLORS.green,
              color: '#0f172a',
              boxShadow: '0 0 8px rgba(124, 255, 133, 0.35)',
            }}
            onClick={saveAll}
            disabled={loading || !mediaId}
          >
            Save All
          </button>
          <button
            className={`rounded font-medium ${compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 text-sm'}`}
            style={{
              backgroundColor: theme.colors.surface.secondary,
              color: theme.colors.text.primary,
              border: `1px solid ${theme.colors.border.primary}`,
            }}
            onClick={retrySync}
            disabled={loading || !mediaId}
            title="Push local tags to the cloud label store"
          >
            Sync
          </button>
        </div>
      </div>
      {status && <p className="text-sm">{status}</p>}
      {local.length === 0 && !loading && (
        <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
          No tags yet. Add bacteria, fungi, or other organisms to label this image.
        </p>
      )}
      {local.map((o, idx) => (
        <div
          key={o.id || idx}
          className={`rounded-md border p-2 ${compact ? 'space-y-2' : 'grid grid-cols-5 gap-2 items-end'}`}
          style={{
            borderColor: getOrganismColor(o.name || 'organism').glow,
            backgroundColor: theme.colors.surface.secondary,
          }}
        >
          <label className="text-[10px] leading-tight">
            <span className="block mb-1 opacity-80">Taxon ID</span>
            <input
              className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`}
              placeholder="Taxon ID"
              value={o.taxonId}
              style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              onChange={(e) => update(idx, { taxonId: e.target.value })}
            />
          </label>
          <label className="text-[10px] leading-tight">
            <span className="block mb-1 opacity-80">Name</span>
            <input
              className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`}
              placeholder="Name"
              value={o.name}
              style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              onChange={(e) => update(idx, { name: e.target.value })}
            />
          </label>
          <label className="text-[10px] leading-tight">
            <span className="block mb-1 opacity-80">Confidence</span>
            <input
              className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`}
              type="number"
              step="0.01"
              min={0}
              max={1}
              style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              placeholder="Confidence"
              value={o.confidence ?? 0}
              onChange={(e) => update(idx, { confidence: parseFloat(e.target.value) })}
            />
          </label>
          <label className="text-[10px] leading-tight">
            <span className="block mb-1 opacity-80">Tags</span>
            <input
              className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`}
              placeholder="Tags (comma)"
              value={(o.tags || []).join(',')}
              style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
              onChange={(e) => update(idx, { tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
            />
          </label>
          <div className={`${compact ? 'flex justify-end' : 'pb-[2px]'}`}>
            <button
              className={`${compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-1 text-sm'} rounded font-medium`}
              style={{
                backgroundColor: BIOLUMINESCENCE_COLORS.coral,
                color: '#ffffff',
                boxShadow: '0 0 8px rgba(255, 107, 107, 0.3)',
              }}
              onClick={() => remove(idx)}
              disabled={loading}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default OrganismAnnotationsPanel;
