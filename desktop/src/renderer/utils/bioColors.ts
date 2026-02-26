export interface BioColorToken {
  bg: string;
  text: string;
  glow: string;
}

export const BIOLUMINESCENCE_COLORS = {
  cyan: '#5df2ff',
  green: '#7cff85',
  violet: '#a78bfa',
  amber: '#ffd166',
  pink: '#ff8ae2',
  rose: '#ff6bb5',
  lilac: '#c77dff',
  blue: '#7aa2ff',
  coral: '#ff6b6b',
} as const;

const defaultText = '#0f172a';

const ORGANISM_COLORS: Record<string, BioColorToken> = {
  fungi: { bg: BIOLUMINESCENCE_COLORS.green, text: defaultText, glow: 'rgba(124, 255, 133, 0.45)' },
  bacteria: { bg: BIOLUMINESCENCE_COLORS.cyan, text: defaultText, glow: 'rgba(93, 242, 255, 0.45)' },
  amoebae: { bg: BIOLUMINESCENCE_COLORS.violet, text: '#ffffff', glow: 'rgba(167, 139, 250, 0.45)' },
  actinobacteria: { bg: BIOLUMINESCENCE_COLORS.amber, text: defaultText, glow: 'rgba(255, 209, 102, 0.45)' },
  protozoa: { bg: BIOLUMINESCENCE_COLORS.rose, text: '#ffffff', glow: 'rgba(255, 107, 181, 0.45)' },
  nematodes: { bg: BIOLUMINESCENCE_COLORS.pink, text: defaultText, glow: 'rgba(255, 138, 226, 0.45)' },
  flagellates: { bg: BIOLUMINESCENCE_COLORS.lilac, text: '#ffffff', glow: 'rgba(199, 125, 255, 0.45)' },
  ciliates: { bg: BIOLUMINESCENCE_COLORS.blue, text: '#ffffff', glow: 'rgba(122, 162, 255, 0.45)' },
};

const fallbackPalette: BioColorToken[] = [
  { bg: BIOLUMINESCENCE_COLORS.cyan, text: defaultText, glow: 'rgba(93, 242, 255, 0.45)' },
  { bg: BIOLUMINESCENCE_COLORS.green, text: defaultText, glow: 'rgba(124, 255, 133, 0.45)' },
  { bg: BIOLUMINESCENCE_COLORS.violet, text: '#ffffff', glow: 'rgba(167, 139, 250, 0.45)' },
  { bg: BIOLUMINESCENCE_COLORS.amber, text: defaultText, glow: 'rgba(255, 209, 102, 0.45)' },
  { bg: BIOLUMINESCENCE_COLORS.rose, text: '#ffffff', glow: 'rgba(255, 107, 181, 0.45)' },
  { bg: BIOLUMINESCENCE_COLORS.lilac, text: '#ffffff', glow: 'rgba(199, 125, 255, 0.45)' },
];

function normalizeOrganismName(name: string): string {
  return name.trim().toLowerCase();
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getOrganismColor(name: string): BioColorToken {
  const normalized = normalizeOrganismName(name);
  if (ORGANISM_COLORS[normalized]) {
    return ORGANISM_COLORS[normalized];
  }
  const fallbackIndex = hashString(normalized || 'unknown') % fallbackPalette.length;
  return fallbackPalette[fallbackIndex];
}

export function summarizeOrganismDetail(detail: unknown): string | null {
  if (!detail || typeof detail !== 'object') {
    return null;
  }

  const record = detail as Record<string, unknown>;

  if (Array.isArray(record.instances) && record.instances.length > 0) {
    const first = record.instances[0] as Record<string, unknown>;
    const parts: string[] = [];

    if (typeof first.diameterUm === 'string' || typeof first.diameterUm === 'number') {
      parts.push(`${first.diameterUm}µm`);
    }
    if (typeof first.lengthUm === 'string' || typeof first.lengthUm === 'number') {
      parts.push(`${first.lengthUm}µm`);
    }
    if (typeof first.type === 'string' && first.type.length > 0) {
      parts.push(first.type);
    }
    if (typeof first.count === 'number') {
      parts.push(`${first.count} count`);
    }
    if (typeof first.color === 'string' && first.color.length > 0) {
      parts.push(first.color);
    }
    if (typeof first.septate === 'boolean') {
      parts.push(first.septate ? 'Septate' : 'Non-septate');
    }

    return parts.length > 0 ? parts.join(' • ') : `${record.instances.length} instance(s)`;
  }

  if (Array.isArray(record.types) && record.types.length > 0) {
    const types = record.types.filter((t): t is string => typeof t === 'string');
    const count = typeof record.count === 'number' ? ` • ${record.count} count` : '';
    return `${types.join(', ')}${count}`;
  }

  if (typeof record.count === 'number') {
    return `${record.count} count`;
  }

  return null;
}
