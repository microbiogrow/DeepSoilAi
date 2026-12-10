import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { BIOLUMINESCENCE_COLORS } from '../utils/bioColors';
import {
  annotationsToChips,
  applyChipsToAnnotations,
  type OrganismDraftChip,
} from '../utils/organismTags';

interface Props {
  mediaIds: string[];
  onApplied?: () => void;
  onClearSelection?: () => void;
}

/**
 * Batch organism tagger for the capture grid.
 *
 * Applies the chip set to every selected image: chips that are on are merged
 * into each image (existing morphology tags preserved), chips that are off are
 * removed, and bacteria stays tagged by default. Each image is saved locally
 * through the same annotation path as the single-image panel and then synced
 * to the cloud label store (queued automatically if the media is not uploaded).
 */
const BatchOrganismTagBar: React.FC<Props> = ({ mediaIds, onApplied, onClearSelection }) => {
  const { theme } = useTheme();
  const [chips, setChips] = React.useState<OrganismDraftChip[]>(() => annotationsToChips([]));
  // Only taxa the reviewer explicitly switched off are removed from images.
  const [removeTaxa, setRemoveTaxa] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (mediaIds.length === 0) setStatus(null);
  }, [mediaIds.length]);

  const toggle = (taxon: string) => {
    setChips((prev) =>
      prev.map((chip) => {
        if (chip.taxon !== taxon) return chip;
        const presence = !chip.presence;
        return {
          ...chip,
          presence,
          count: presence && chip.count.trim() === '' && taxon !== 'bacteria' ? '1' : chip.count,
        };
      }),
    );
    setRemoveTaxa((prev) =>
      prev.includes(taxon) ? prev.filter((item) => item !== taxon) : [...prev, taxon],
    );
  };

  const setCount = (taxon: string, value: string) => {
    setChips((prev) => prev.map((chip) => (chip.taxon === taxon ? { ...chip, count: value } : chip)));
  };

  const apply = async () => {
    if (mediaIds.length === 0) return;
    setBusy(true);
    setStatus(null);
    let saved = 0;
    let failed = 0;

    for (const mediaId of mediaIds) {
      try {
        const rows = await window.electronAPI.getOrganismsForMedia(mediaId);
        const existing = (rows || []).map((r: any) => ({
          id: r.id,
          mediaId: r.media_id,
          taxonId: r.taxon_id,
          name: r.name,
          confidence: r.confidence ?? undefined,
          tags: r.tags || [],
        }));

        const merged = applyChipsToAnnotations(existing, chips, removeTaxa);
        await window.electronAPI.saveOrganismAnnotations(
          mediaId,
          merged.map((o) => ({
            id: o.id,
            taxonId: o.taxonId,
            name: o.name,
            confidence: o.confidence,
            tags: o.tags || [],
          })),
        );
        saved += 1;

        // Best-effort cloud sync; syncMediaLabels queues when media isn't uploaded.
        try {
          await window.electronAPI.syncMediaLabels(mediaId);
        } catch {
          /* retried by the background drainer */
        }
      } catch (err) {
        console.warn('Batch tag failed for media', mediaId, err);
        failed += 1;
      }
    }

    setBusy(false);
    setStatus(
      failed === 0
        ? `✅ Tagged ${saved} image(s)`
        : `⚠️ Tagged ${saved}, failed ${failed}`,
    );
    onApplied?.();
    setTimeout(() => setStatus(null), 4000);
  };

  return (
    <div
      className="rounded-lg border p-3 space-y-2"
      style={{
        borderColor: theme.colors.border.primary,
        backgroundColor: theme.colors.surface.secondary,
        color: theme.colors.text.primary,
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">
          Batch tags — {mediaIds.length} image{mediaIds.length === 1 ? '' : 's'} selected
        </h4>
        <div className="flex items-center gap-2">
          {onClearSelection && (
            <button
              className="rounded px-2 py-0.5 text-xs"
              style={{
                backgroundColor: theme.colors.surface.primary,
                border: `1px solid ${theme.colors.border.primary}`,
                color: theme.colors.text.primary,
              }}
              onClick={onClearSelection}
              disabled={busy}
            >
              Clear
            </button>
          )}
          <button
            className="rounded px-2 py-1 text-xs font-medium"
            style={{
              backgroundColor: BIOLUMINESCENCE_COLORS.green,
              color: '#0f172a',
              boxShadow: '0 0 8px rgba(124, 255, 133, 0.35)',
            }}
            onClick={apply}
            disabled={busy || mediaIds.length === 0}
          >
            {busy ? 'Applying…' : `Apply to ${mediaIds.length}`}
          </button>
        </div>
      </div>

      {status && <p className="text-xs">{status}</p>}

      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <div
            key={chip.taxon}
            className="flex items-center gap-1 rounded-full border px-2 py-0.5"
            style={{
              borderColor: chip.presence
                ? BIOLUMINESCENCE_COLORS.green
                : theme.colors.border.primary,
              backgroundColor: chip.presence
                ? 'rgba(124, 255, 133, 0.08)'
                : 'transparent',
            }}
          >
            <button
              type="button"
              className="text-[11px]"
              onClick={() => toggle(chip.taxon)}
              disabled={busy}
            >
              {chip.presence ? '✓ ' : '+ '}
              {chip.label}
            </button>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              className="w-12 rounded border px-1 text-right text-[11px]"
              placeholder={chip.taxon === 'bacteria' ? 'count' : '1'}
              value={chip.count}
              disabled={!chip.presence || busy}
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
      <p className="text-[10px] opacity-70">
        Only ticked chips are written. Unticking a chip you turned on removes it from every
        selected image; untouched tags are left alone.
      </p>
    </div>
  );
};

export default BatchOrganismTagBar;
