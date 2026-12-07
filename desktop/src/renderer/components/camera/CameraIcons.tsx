/**
 * Presentational camera action icons.
 *
 * These used to be declared *inside* the Camera page component. Defining a
 * component inside another component gives it a new identity on every render,
 * so React unmounts and remounts the subtree each time. They live at module
 * scope now and are stable across renders.
 */
import React, { useId, useMemo } from 'react';
import { useTheme } from '../../contexts/ThemeContext';

function useActionGlowDefs(c1: string, c2: string) {
  const rawId = useId();
  const uid = useMemo(() => String(rawId).replace(/[:]/g, '-'), [rawId]);
  const gradId = `action-grad-${uid}`;
  const filterId = `action-glow-${uid}`;
  const Defs = (
    <defs>
      <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={c1} />
        <stop offset="100%" stopColor={c2} />
      </linearGradient>
      <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="1.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>
  );
  return { gradId, filterId, Defs };
}

export const IconCapture: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
  const { theme } = useTheme();
  const { gradId, filterId, Defs } = useActionGlowDefs('#5df2ff', '#a78bfa');
  const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
  const f = hover && !disabled ? `url(#${filterId})` : undefined;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
      {hover && !disabled && Defs}
      <rect x="3" y="6" width="18" height="14" rx="3" />
      <path d="M8 6l2-2h4l2 2" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
};

export const IconVideo: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
  const { theme } = useTheme();
  const { gradId, filterId, Defs } = useActionGlowDefs('#ff8ae2', '#ffd166');
  const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
  const f = hover && !disabled ? `url(#${filterId})` : undefined;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
      {hover && !disabled && Defs}
      <rect x="3" y="5" width="14" height="14" rx="2" />
      <polygon points="17,9 22,12 17,15" />
    </svg>
  );
};

export const IconNext: React.FC<{ disabled?: boolean; hover?: boolean }> = ({ disabled, hover }) => {
  const { theme } = useTheme();
  const { gradId, filterId, Defs } = useActionGlowDefs('#7cff85', '#5df2ff');
  const stroke = disabled ? '#7a7a7a' : hover ? `url(#${gradId})` : theme.colors.text.primary;
  const f = hover && !disabled ? `url(#${filterId})` : undefined;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
      {hover && !disabled && Defs}
      <path d="M5 12h12" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
};

export const IconPosition: React.FC<{ hover?: boolean }> = ({ hover }) => {
  const { theme } = useTheme();
  const { gradId, filterId, Defs } = useActionGlowDefs('#ffd166', '#ff6bb5');
  const stroke = hover ? `url(#${gradId})` : theme.colors.text.primary;
  const f = hover ? `url(#${filterId})` : undefined;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
      {hover && Defs}
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
};

export const IconGear: React.FC<{ hover?: boolean }> = ({ hover }) => {
  const { theme } = useTheme();
  const { gradId, filterId, Defs } = useActionGlowDefs('#a78bfa', '#5df2ff');
  const stroke = hover ? `url(#${gradId})` : theme.colors.text.primary;
  const f = hover ? `url(#${filterId})` : undefined;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" filter={f}>
      {hover && Defs}
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a7.8 7.8 0 000-6l-2.1-.5a6.2 6.2 0 00-1.2-2l1-1.9a7.8 7.8 0 00-6 0l-1 1.9a6.2 6.2 0 00-2 1.2l-1.9-1a7.8 7.8 0 000 6l1.9 1a6.2 6.2 0 002 1.2l1 1.9a7.8 7.8 0 006 0l-1-1.9a6.2 6.2 0 001.2-2l2.1-.5z" />
    </svg>
  );
};

/** Tiny sparkline for inline metrics. */
export const SparklineMini: React.FC<{ values: number[]; width?: number; height?: number; color?: string }> = ({
  values,
  width = 60,
  height = 16,
  color = 'var(--color-primary)',
}) => {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((v, i) => {
      const x = Math.round(i * step);
      const y = Math.round(height - ((v - min) / range) * height);
      return `${x},${y}`;
    })
    .join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0">
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const IconTrendUp: React.FC<{ up?: boolean; down?: boolean }> = ({ up, down }) => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
    {up && <path d="M3 17l6-6 4 4 8-8" />}
    {down && <path d="M3 7l6 6 4-4 8 8" />}
  </svg>
);
