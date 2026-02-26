import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { OrganismAnnotation } from '../../shared/types/metadata';
import { BIOLUMINESCENCE_COLORS, getOrganismColor } from '../utils/bioColors';

interface Props {
  value: OrganismAnnotation[];
  onChange: (next: OrganismAnnotation[]) => void;
  mediaId?: string;
  compact?: boolean;
}

const OrganismAnnotationsPanel: React.FC<Props> = ({ value, onChange, mediaId, compact = false }) => {
  const { theme } = useTheme();
  const [local, setLocal] = React.useState<OrganismAnnotation[]>(value || []);
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      if (!mediaId) return;
      try {
        setLoading(true);
        const rows = await window.electronAPI.getOrganismsForMedia(mediaId);
        const mapped: OrganismAnnotation[] = (rows || []).map((r: any) => ({
          taxonId: r.taxon_id,
          name: r.name,
          confidence: r.confidence,
          tags: r.tags || [],
        }));
        setLocal(mapped);
        onChange(mapped);
      } catch (err) {
        console.warn('Failed to load annotations:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaId]);

  const add = () => {
    const next = [...local, { taxonId: '', name: '', confidence: 0.9 }];
    setLocal(next);
    onChange(next);
  };

  const update = (idx: number, patch: Partial<OrganismAnnotation>) => {
    const next = local.map((o, i) => (i === idx ? { ...o, ...patch } : o));
    setLocal(next);
    onChange(next);
  };

  const remove = (idx: number) => {
    const next = local.filter((_, i) => i !== idx);
    setLocal(next);
    onChange(next);
  };

  const saveAll = async () => {
    if (!mediaId) return;
    try {
      setLoading(true);
      for (const o of local) {
        await window.electronAPI.createOrganismAnnotation({
          media_id: mediaId,
          taxon_id: o.taxonId,
          name: o.name,
          confidence: o.confidence ?? 0.5,
          tags: o.tags || [],
        });
      }
      setStatus('✅ Saved annotations');
      setTimeout(() => setStatus(null), 2000);
    } catch (err) {
      console.warn('Failed to save annotations:', err);
      setStatus('❌ Save failed');
      setTimeout(() => setStatus(null), 2000);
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
                disabled={loading}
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
            </div>
          </div>
      {status && <p className="text-sm">{status}</p>}
          {local.map((o, idx) => (
            <div
              key={idx}
              className={`rounded-md border p-2 ${compact ? 'space-y-2' : 'grid grid-cols-5 gap-2 items-end'}`}
              style={{
                borderColor: getOrganismColor(o.name || 'organism').glow,
                backgroundColor: theme.colors.surface.secondary,
              }}
            >
              <label className="text-[10px] leading-tight">
                <span className="block mb-1 opacity-80">Taxon ID</span>
                <input className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Taxon ID" value={o.taxonId}
                  style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  onChange={e => update(idx, { taxonId: e.target.value })}
                />
              </label>
              <label className="text-[10px] leading-tight">
                <span className="block mb-1 opacity-80">Name</span>
                <input className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Name" value={o.name}
                  style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  onChange={e => update(idx, { name: e.target.value })}
                />
              </label>
              <label className="text-[10px] leading-tight">
                <span className="block mb-1 opacity-80">Confidence</span>
                <input className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`} type="number" step="0.01" min={0} max={1}
                  style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  placeholder="Confidence" value={o.confidence ?? 0}
                  onChange={e => update(idx, { confidence: parseFloat(e.target.value) })}
                />
              </label>
              <label className="text-[10px] leading-tight">
                <span className="block mb-1 opacity-80">Tags</span>
                <input className={`w-full border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Tags (comma)" value={(o.tags || []).join(',')}
                  style={{ backgroundColor: theme.colors.surface.primary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                  onChange={e => update(idx, { tags: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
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
