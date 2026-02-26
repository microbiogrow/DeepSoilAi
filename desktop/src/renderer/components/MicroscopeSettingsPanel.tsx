import React from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { MicroscopeSettings } from '../../shared/types/metadata';

interface Props {
       value: MicroscopeSettings | undefined;
       onChange: (next: MicroscopeSettings) => void;
       mediaId?: string;
       slideId?: string;
       compact?: boolean;
}

const MicroscopeSettingsPanel: React.FC<Props> = ({ value, onChange, mediaId, slideId, compact = false }) => {
       const { theme } = useTheme();
       const [local, setLocal] = React.useState<MicroscopeSettings>(value || {});
       const [loading, setLoading] = React.useState(false);
       const [status, setStatus] = React.useState<string | null>(null);

       const fromDbRow = (row: any): MicroscopeSettings => ({
              objective: row?.objective,
              tubeMag: row?.tube_mag,
              totalMag: row?.total_mag,
              exposureMs: row?.exposure_ms,
              gain: row?.gain,
              whiteBalance: row?.white_balance,
              illumination: row?.illumination,
              notes: row?.notes,
       });

       const toDbRow = (settings: MicroscopeSettings) => ({
              objective: settings.objective,
              tube_mag: settings.tubeMag,
              total_mag: settings.totalMag,
              exposure_ms: settings.exposureMs,
              gain: settings.gain,
              white_balance: settings.whiteBalance,
              illumination: settings.illumination,
              notes: settings.notes,
       });

       React.useEffect(() => {
              const load = async () => {
                     if (!mediaId) return;
                     try {
                            setLoading(true);
                            const settings = await window.electronAPI.getMicroscopeSettingsForMedia(mediaId);
                            if (settings) {
                                   const mapped = fromDbRow(settings);
                                   setLocal(mapped);
                                   onChange(mapped);
                                   return;
                            }

                            if (slideId) {
                                   const defaults = await window.electronAPI.getSlideDefaults(slideId);
                                   if (defaults) {
                                          const mapped: MicroscopeSettings = {
                                                 objective: defaults.objective,
                                                 totalMag: defaults.total_mag,
                                                 cameraModel: defaults.camera_model || defaults.camera_resolution,
                                                 microscopeModel: defaults.microscope_model,
                                                 notes: defaults.notes,
                                                 eyepieceFactor: defaults.eyepiece_factor,
                                          };
                                          setLocal(mapped);
                                          onChange(mapped);
                                   }
                            }
                     } catch (err) {
                            console.warn('Failed to load microscope settings:', err);
                     } finally {
                            setLoading(false);
                     }
              };
              load();
              // eslint-disable-next-line react-hooks/exhaustive-deps
       }, [mediaId, slideId]);

       const update = (patch: Partial<MicroscopeSettings>) => {
              const next = { ...local, ...patch };
              setLocal(next);
              onChange(next);
       };

       const parseEyepiece = (val: string | number | undefined): number => {
              const n = typeof val === 'number' ? val : parseInt(String(val || '10').replace(/[^0-9]/g, ''));
              return !isNaN(n) && n > 0 ? n : 10;
       };

       const computeTotalFromObjective = (objective?: string, eyepiece?: string | number): number | undefined => {
              if (!objective) return undefined;
              const obj = parseInt(objective.replace(/[^0-9]/g, ''));
              if (isNaN(obj) || obj <= 0) return undefined;
              const ep = parseEyepiece(eyepiece);
              return obj * ep;
       };

       const inferObjectiveFromTotal = (total?: number, eyepiece?: string | number): string | undefined => {
              if (!total || total <= 0) return undefined;
              const ep = parseEyepiece(eyepiece);
              const approx = Math.round(total / ep);
              const candidates = [4, 10, 20, 40];
              const nearest = candidates.reduce((prev, curr) => (Math.abs(curr - approx) < Math.abs(prev - approx) ? curr : prev), candidates[0]);
              return `${nearest}x`;
       };

       const save = async () => {
              if (!mediaId) return;
              try {
                     setLoading(true);
                     await window.electronAPI.upsertMicroscopeSettings({
                            media_id: mediaId,
                            ...toDbRow(local),
                     } as any);
                     setStatus('✅ Settings saved');
                     setTimeout(() => setStatus(null), 2000);
              } catch (err) {
                     console.warn('Failed to save microscope settings:', err);
                     setStatus('❌ Save failed');
                     setTimeout(() => setStatus(null), 2000);
              } finally {
                     setLoading(false);
              }
       };

       return (
              <div className="p-2 space-y-3" style={{ color: theme.colors.text.primary }}>
                     <div className="flex items-center justify-between">
                            <h3 className={`font-semibold ${compact ? 'text-xs' : ''}`}>Microscope Settings</h3>
                            <button className={`bg-green-600 text-white rounded ${compact ? 'px-2 py-0.5 text-xs' : 'px-2 py-1'}`} onClick={save} disabled={loading || !mediaId}>Save</button>
                     </div>
                     {status && <p className="text-sm">{status}</p>}
                     <div className={`${compact ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'}`}>
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Objective (e.g., 40x)" value={local.objective || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => {
                                                         const objective = e.target.value;
                                                         const total = computeTotalFromObjective(objective, local.eyepieceFactor);
                                                         update({ objective, totalMag: total });
                                                  }} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Eyepiece (×)" value={String(local.eyepieceFactor ?? '10')}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => {
                                                         const ep = e.target.value;
                                                         const total = computeTotalFromObjective(local.objective, ep);
                                                         update({ eyepieceFactor: ep, totalMag: total });
                                                  }} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} type="number" step="0.1" placeholder="Tube Mag" value={local.tubeMag ?? ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ tubeMag: parseFloat(e.target.value) })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} type="number" step="1" placeholder="Total Mag" value={local.totalMag ?? ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => {
                                                         const total = parseInt(e.target.value || '0');
                                                         const objective = inferObjectiveFromTotal(total, local.eyepieceFactor);
                                                         update({ totalMag: isNaN(total) ? undefined : total, objective });
                                                  }} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Camera Model" value={local.cameraModel || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ cameraModel: e.target.value })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Microscope Model" value={local.microscopeModel || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ microscopeModel: e.target.value })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} type="number" step="0.1" placeholder="Exposure (ms)" value={local.exposureMs ?? ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ exposureMs: parseFloat(e.target.value) })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} type="number" step="0.1" placeholder="Gain" value={local.gain ?? ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ gain: parseFloat(e.target.value) })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="White Balance" value={local.whiteBalance || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ whiteBalance: e.target.value })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'}`} placeholder="Illumination" value={local.illumination || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ illumination: e.target.value })} />
                            <input className={`border ${compact ? 'p-1 text-xs' : 'p-1'} ${compact ? '' : 'col-span-2'}`} placeholder="Notes" value={local.notes || ''}
                                                  style={{ backgroundColor: theme.colors.surface.secondary, color: theme.colors.text.primary, borderColor: theme.colors.border.primary }}
                                                  onChange={e => update({ notes: e.target.value })} />
                     </div>
                           <p className="text-xs" style={{ color: theme.colors.text.secondary }}>
                                  Tip: Eyepiece is usually 10× and may be bypassed by some camera paths. If unsure, leave 10×.
                           </p>
              </div>
       );
};

export default MicroscopeSettingsPanel;
