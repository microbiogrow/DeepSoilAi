import React, { useEffect, useId, useMemo, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import type { CurrentEquipment } from '../../shared/types/metadata';

interface Props {
  title?: string;
}

const EquipmentSettingsPanel: React.FC<Props> = ({ title = 'Microscope Equipment' }) => {
  const { theme } = useTheme();
  const [equipment, setEquipment] = useState<CurrentEquipment>({});
  const [eqForm, setEqForm] = useState<CurrentEquipment>({ objectives: [{}] });
  const [status, setStatus] = useState<string | null>(null);

  const DEFAULT_SLIDE_SIZE = '1" × 3" (25 × 75 mm), 1.0–1.2 mm thick';
  const DEFAULT_COVERSLIP_SIZE = '18 × 18 mm, 0.13–0.17 mm thick';

  const has40xObjective = (objs: NonNullable<CurrentEquipment['objectives']>) => {
    try {
      return (objs || []).some((o) => {
        const m = o?.mag;
        if (m == null) return false;
        if (typeof m === 'number') return m === 40;
        const s = String(m).toLowerCase().replace(/\s/g, '');
        return s === '40' || s === '40x';
      });
    } catch {
      return false;
    }
  };
  const isValidEq = (
    Boolean((eqForm.microscopeMake || '').trim()) || Boolean((eqForm.microscopeModel || '').trim())
  ) && (
    Boolean((eqForm.cameraMake || '').trim()) || Boolean((eqForm.cameraModel || '').trim())
  ) && has40xObjective(eqForm.objectives || []);

  // Load current equipment
  useEffect(() => {
    (async () => {
      try {
        try {
          const ls = window.localStorage.getItem('current_equipment');
          if (ls) {
            const parsed = JSON.parse(ls);
            if (parsed && typeof parsed === 'object') setEquipment(parsed);
          }
        } catch {}
        if (window?.electronAPI?.getCurrentEquipment) {
          const eq = await window.electronAPI.getCurrentEquipment();
          if (eq && Object.keys(eq).length > 0) setEquipment(eq);
        }
      } catch (e) {
        console.warn('[EquipmentSettings] Failed to load equipment:', e);
      }
    })();
    const off = window.electronAPI.onEquipmentUpdate?.((eq: CurrentEquipment) => {
      const effective = eq || {};
      setEquipment(effective);
      try { window.localStorage.setItem('current_equipment', JSON.stringify(effective)); } catch {}
    });
    return () => { try { if (off && typeof off === 'function') off(); } catch {} };
  }, []);

  useEffect(() => {
    setEqForm({
      microscopeMake: equipment.microscopeMake || '',
      microscopeModel: equipment.microscopeModel || '',
      computer: equipment.computer || '',
      cameraMake: equipment.cameraMake || '',
      cameraModel: equipment.cameraModel || '',
      objectives: (equipment.objectives && equipment.objectives.length > 0) ? equipment.objectives.map(o => ({
        make: o.make || '',
        model: o.model || '',
        type: o.type || '',
        mag: (o.mag as any) || ''
      })) : [{}],
      slideSize: equipment.slideSize || DEFAULT_SLIDE_SIZE,
      coverslipSize: equipment.coverslipSize || DEFAULT_COVERSLIP_SIZE
    });
  }, [equipment]);

  const save = async () => {
    try {
      const payload: CurrentEquipment = {
        microscopeMake: (eqForm.microscopeMake || '').trim() || undefined,
        microscopeModel: (eqForm.microscopeModel || '').trim() || undefined,
        computer: (eqForm.computer || '').trim() || undefined,
        cameraMake: (eqForm.cameraMake || '').trim() || undefined,
        cameraModel: (eqForm.cameraModel || '').trim() || undefined,
        objectives: (eqForm.objectives || [])
          .map(o => ({
            make: (o.make || '').trim() || undefined,
            model: (o.model || '').trim() || undefined,
            type: (o.type || '').trim() || undefined,
            mag: (typeof o.mag === 'string' ? (o.mag || '').trim() : o.mag) || undefined,
          }))
          .filter(o => o.make || o.model || o.type || o.mag !== undefined),
        slideSize: (eqForm.slideSize || '').trim() || undefined,
        coverslipSize: (eqForm.coverslipSize || '').trim() || undefined,
      };
      setEquipment(payload);
      try { window.localStorage.setItem('current_equipment', JSON.stringify(payload)); } catch {}
      if (window?.electronAPI?.setCurrentEquipment) {
        const persisted = await window.electronAPI.setCurrentEquipment(payload);
        const effective = (persisted && Object.keys(persisted).length > 0) ? persisted : payload;
        setEquipment(effective);
        try { window.localStorage.setItem('current_equipment', JSON.stringify(effective)); } catch {}
      }
      setStatus('✅ Equipment saved');
      setTimeout(() => setStatus(null), 2000);
    } catch (e) {
      console.error('[EquipmentSettings] Failed to save equipment:', e);
      setStatus('❌ Save failed');
      setTimeout(() => setStatus(null), 2000);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium" style={{ color: theme.colors.text.primary }}>{title}</h3>
        <button
          onClick={save}
          className="text-sm px-3 py-1 rounded border"
          disabled={!isValidEq}
          style={{ borderColor: 'rgba(124,255,133,0.35)', color: theme.colors.text.primary, backgroundColor: isValidEq ? theme.colors.surface.secondary : 'transparent', opacity: isValidEq ? 1 : 0.6 }}
        >Save</button>
      </div>
      {status && <p className="text-sm" style={{ color: theme.colors.text.secondary }}>{status}</p>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          placeholder="Microscope Make"
          value={eqForm.microscopeMake || ''}
          onChange={(e) => setEqForm((p) => ({ ...p, microscopeMake: e.target.value }))}
          className="px-3 py-2 rounded border bg-transparent"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
        />
        <input
          placeholder="Microscope Model"
          value={eqForm.microscopeModel || ''}
          onChange={(e) => setEqForm((p) => ({ ...p, microscopeModel: e.target.value }))}
          className="px-3 py-2 rounded border bg-transparent"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          placeholder="Camera Make"
          value={eqForm.cameraMake || ''}
          onChange={(e) => setEqForm((p) => ({ ...p, cameraMake: e.target.value }))}
          className="px-3 py-2 rounded border bg-transparent"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
        />
        <input
          placeholder="Camera Model"
          value={eqForm.cameraModel || ''}
          onChange={(e) => setEqForm((p) => ({ ...p, cameraModel: e.target.value }))}
          className="px-3 py-2 rounded border bg-transparent"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-1 gap-3">
        <input
          placeholder="Computer"
          value={eqForm.computer || ''}
          onChange={(e) => setEqForm((p) => ({ ...p, computer: e.target.value }))}
          className="px-3 py-2 rounded border bg-transparent"
          style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
        />
      </div>
      <div className="space-y-2">
        {(eqForm.objectives || []).map((o, idx) => (
          <div key={idx} className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <input
              placeholder="Objective Make/Model"
              value={`${o.make || ''}${(o.make && o.model) ? '/' : ''}${o.model || ''}`}
              onChange={(e) => {
                const val = e.target.value;
                let mk = '';
                let mdl = '';
                const parts = val.split('/')
                  .map(s => s.trim())
                  .filter(Boolean);
                if (parts.length > 1) {
                  mk = parts[0];
                  mdl = parts.slice(1).join('/');
                } else {
                  const sp = val.indexOf(' ');
                  if (sp > -1) {
                    mk = val.slice(0, sp).trim();
                    mdl = val.slice(sp + 1).trim();
                  } else {
                    mk = val.trim();
                    mdl = '';
                  }
                }
                setEqForm((p) => ({
                  ...p,
                  objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, make: mk, model: mdl } : x)
                }));
              }}
              className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-3"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            />
            <input
              placeholder="Type (e.g., Plan)"
              value={o.type || ''}
              onChange={(e) => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, type: e.target.value } : x) }))}
              className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-2"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            />
            <input
              placeholder="Mag (e.g., 40x)"
              value={(o.mag as any) || ''}
              onChange={(e) => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).map((x, i) => i === idx ? { ...x, mag: e.target.value } : x) }))}
              className="px-3 py-2 text-sm rounded border bg-transparent md:col-span-1"
              style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
            />
            {(eqForm.objectives || []).length > 1 && (
              <button
                onClick={() => setEqForm((p) => ({ ...p, objectives: (p.objectives || []).filter((_, i) => i !== idx) }))}
                className="text-xs px-3 py-2 rounded border md:col-span-1"
                style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.secondary }}
              >
                Remove
              </button>
            )}
          </div>
        ))}
        <div className="flex justify-end pt-2">
          <button
            onClick={() => setEqForm((p) => ({ ...p, objectives: [ ...(p.objectives || []), {} ] }))}
            className="text-xs px-3 py-1 rounded border"
            style={{ borderColor: 'rgba(93,242,255,0.35)', color: theme.colors.text.primary, backgroundColor: theme.colors.surface.secondary, boxShadow: '0 0 0 1px rgba(93,242,255,0.25), 0 0 14px rgba(93,242,255,0.12)' }}
          >
            Add Objective
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
          <input
            placeholder="Slide size (e.g., 25×75 mm)"
            value={eqForm.slideSize || ''}
            onChange={(e) => setEqForm((p) => ({ ...p, slideSize: e.target.value }))}
            className="px-3 py-2 rounded border bg-transparent"
            style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          />
          <input
            placeholder="Coverslip size (e.g., 18×18 mm)"
            value={eqForm.coverslipSize || ''}
            onChange={(e) => setEqForm((p) => ({ ...p, coverslipSize: e.target.value }))}
            className="px-3 py-2 rounded border bg-transparent"
            style={{ borderColor: theme.colors.border.primary, color: theme.colors.text.primary }}
          />
        </div>
      </div>
      <div className="mt-2">
        {has40xObjective(equipment.objectives || []) ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
                style={{ border: '1px solid rgba(124,255,133,0.35)', color: '#8ef0a0', background: 'rgba(255,255,255,0.02)' }}>
            ✓ Meets standard: 40x objective present
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full"
                style={{ border: '1px solid rgba(255,209,102,0.35)', color: '#ffd166', background: 'rgba(255,255,255,0.02)' }}>
            ! Requires 40x objective (400× total mag)
          </span>
        )}
      </div>
    </div>
  );
};

export default EquipmentSettingsPanel;
