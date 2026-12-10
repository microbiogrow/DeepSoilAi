import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { OrganismAnnotation } from '../../shared/types/metadata';
import { BIOLUMINESCENCE_COLORS } from '../utils/bioColors';
import {
  annotationsToChips,
  chipsToAnnotations,
  type OrganismDraftChip,
} from '../utils/organismTags';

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

/**
 * Quick organism tagger for one image.
 *
 * Chips replace the old free-text rows: bacteria is tagged by default (with an
 * optional count of what the reviewer can see), every other organism starts at
 * a count of 1 when selected, and an explicit `presence=false` tag records a
 * deliberate "no bacteria" call. Counts and presence ride in the annotation
 * tags, so the cloud label sync needs no schema change.
 */
const OrganismAnnotationsPanel: React.FC<Props> = ({ mediaId, compact = false }) => {
  const { theme } = useTheme();
  const [chips, setChips] = React.useState<OrganismDraftChip[]>(() => annotationsToChips([]));
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [dirty, setDirty] = React.useState(false);

  const toAnnotations = React.useCallback(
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
        setChips(annotationsToChips([]));
        return;
      }
      try {
        setLoading(true);
        const rows = await window.electronAPI.getOrganismsForMedia(mediaId);
        if (!cancelled) {
          setChips(annotationsToChips(toAnnotations(rows)));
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
  }, [mediaId, toAnnotations]);

  const toggle = (taxon: string) => {
    setDirty(true);
    setChips((prev) =>
      prev.map((chip) => {
        if (chip.taxon !== taxon) return chip;
        const presence = !chip.presence;
        return {
          ...chip,
          presence,
          // Selecting a new organism defaults its count to 1.
          count: presence && chip.count.trim() === '' && taxon !== 'bacteria' ? '1' : chip.count,
        };
      }),
    );
  };

  const setCount = (taxon: string, value: string) => {
    setDirty(true);
    setChips((prev) => prev.map((chip) => (chip.taxon === taxon ? { ...chip, count: value } : chip)));
  };

  const saveAll = async () => {
    if (!mediaId) return;
    try {
      setLoading(true);
      const annotations = chipsToAnnotations(chips);
      const result = await window.electronAPI.saveOrganismAnnotations(
        mediaId,
        annotations.map((o) => ({
          id: o.id,
          taxonId: o.taxonId,
          name: o.name,
          confidence: o.confidence,
          tags: o.tags || [],
        })),
      );

      if (result?.annotations) setChips(annotationsToChips(toAnnotations(result.annotations)));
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

  const activeCount = chips.filter((chip) => chip.presence).length;

  return (
    <div className="p-2 space-y-3" style={{ color: theme.colors.text.primary }}>
      <div className="flex items-center justify-between">
        <h3 className={`font-semibold flex items-center gap-2 ${compact ? 'text-xs' : ''}`}>
          <span aria-hidden="true">🧬</span>
          <span>Organism Tags</span>
          <span className="text-[10px] opacity-70">{activeCount} tagged</span>
          {dirty && <span className="text-[10px] opacity-70">(unsaved)</span>}
        </h3>
        <div className="flex items-center gap-2 flex-wrap">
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
            Save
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

      <div className="space-y-1.5">
        {chips.map((chip) => (
          <div
            key={chip.taxon}
            className="flex items-center gap-2 rounded-md border px-2 py-1"
            style={{
              borderColor: chip.presence
                ? BIOLUMINESCENCE_COLORS.green
                : theme.colors.border.primary,
              backgroundColor: chip.presence
                ? 'rgba(124, 255, 133, 0.08)'
                : theme.colors.surface.secondary,
            }}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
              onClick={() => toggle(chip.taxon)}
              disabled={loading || !mediaId}
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded border text-[10px]"
                style={{
                  borderColor: chip.presence
                    ? BIOLUMINESCENCE_COLORS.green
                    : theme.colors.border.primary,
                  backgroundColor: chip.presence ? BIOLUMINESCENCE_COLORS.green : 'transparent',
                  color: '#0f172a',
                }}
              >
                {chip.presence ? '✓' : ''}
              </span>
              <span className={`truncate ${compact ? 'text-xs' : 'text-sm'}`}>{chip.label}</span>
              {chip.taxon === 'bacteria' && chip.presence && (
                <span className="text-[10px] opacity-60">default</span>
              )}
            </button>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              className={`border text-right ${compact ? 'w-14 p-0.5 text-xs' : 'w-16 p-1 text-sm'}`}
              placeholder={chip.taxon === 'bacteria' ? 'count' : '1'}
              value={chip.count}
              disabled={!chip.presence || loading || !mediaId}
              onChange={(e) => setCount(chip.taxon, e.target.value)}
              style={{
                backgroundColor: theme.colors.surface.primary,
                color: theme.colors.text.primary,
                borderColor: theme.colors.border.primary,
              }}
              aria-label={`${chip.label} count`}
            />
          </div>
        ))}
      </div>

      <p className="text-[10px] opacity-70" style={{ color: theme.colors.text.secondary }}>
        Bacteria is tagged by default — add a count when you can. Other organisms start at 1.
        Unticking bacteria records an explicit “none seen”.
      </p>
    </div>
  );
};

export default OrganismAnnotationsPanel;
