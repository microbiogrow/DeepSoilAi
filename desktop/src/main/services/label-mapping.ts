/**
 * Map local desktop organism annotations to the production media_labels API.
 *
 * Desktop annotations are image-level: taxon + free-form morphology tags. The
 * backend normalizes taxa again, but doing it here keeps instance indices and
 * attributes stable and makes the payload testable without Electron.
 */
import type { OrganismAnnotation } from '../../shared/types/metadata';

export interface MediaLabelPayload {
  taxon: string;
  presence: boolean;
  instance_index: number;
  attributes: Record<string, unknown>;
  confidence: number | null;
  source: 'desktop_annotation' | 'desktop_capture';
  review_status: 'confirmed';
  external_ref: string | null;
}

const TAXON_ALIASES: Record<string, string> = {
  bacteria: 'bacteria',
  bacterium: 'bacteria',
  fungi: 'fungi',
  fungus: 'fungi',
  fungal: 'fungi',
  hyphae: 'fungi',
  hypha: 'fungi',
  amoebae: 'amoebae',
  amoeba: 'amoebae',
  ciliates: 'ciliates',
  ciliate: 'ciliates',
  flagellates: 'flagellates',
  flagellate: 'flagellates',
  actinobacteria: 'actinobacteria',
  actino: 'actinobacteria',
  actinomycete: 'actinobacteria',
  actinomycetes: 'actinobacteria',
  oomycete: 'oomycete',
  oomycetes: 'oomycete',
  nematodes: 'nematodes',
  nematode: 'nematodes',
};

export function normalizeTaxonKey(raw: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  if (!cleaned) return '';
  return TAXON_ALIASES[cleaned] ?? cleaned;
}

function normalizeTagKey(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
}

/**
 * Parse tags such as `fungi:diameter=12um`, `fungi:septate`, `bacteria:cocci`
 * into grouped attributes. Units become explicit key suffixes (`_um`, `_pct`).
 */
export function parseAnnotationTags(raw: unknown): Record<string, unknown> {
  let tags: string[] = [];
  if (Array.isArray(raw)) {
    tags = raw.filter((t): t is string => typeof t === 'string');
  } else if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) tags = parsed.filter((t): t is string => typeof t === 'string');
    } catch {
      tags = raw.split(',').map((t) => t.trim()).filter(Boolean);
    }
  }

  const attributes: Record<string, unknown> = {};
  const grouped: Record<string, Record<string, unknown>> = {};
  const other: string[] = [];

  for (const tag of tags) {
    if (tag === 'user-selected') continue;
    const sep = tag.indexOf(':');
    if (sep <= 0) {
      other.push(tag);
      continue;
    }
    const group = normalizeTaxonKey(tag.slice(0, sep));
    const rest = tag.slice(sep + 1).trim();
    if (!group || !rest) continue;

    grouped[group] ??= {};

    const eq = rest.indexOf('=');
    if (eq > 0) {
      const key = normalizeTagKey(rest.slice(0, eq));
      const value = rest.slice(eq + 1).trim();
      const measured = value.match(/^(-?\d+(?:\.\d+)?)(um|mm|cm|%)$/i);
      if (measured) {
        const unit = measured[2].toLowerCase();
        let outKey = key;
        if (unit === 'um' && !outKey.endsWith('_um')) outKey = `${outKey}_um`;
        else if (unit === 'mm' && !outKey.endsWith('_mm')) outKey = `${outKey}_mm`;
        else if (unit === 'cm' && !outKey.endsWith('_cm')) outKey = `${outKey}_cm`;
        else if (unit === '%' && !outKey.endsWith('_pct')) outKey = `${outKey}_pct`;
        grouped[group][outKey] = Number(measured[1]);
      } else if (value === 'true' || value === 'false') {
        grouped[group][key] = value === 'true';
      } else {
        grouped[group][key] = /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : value;
      }
    } else {
      grouped[group][normalizeTagKey(rest)] = true;
    }
  }

  for (const [group, values] of Object.entries(grouped)) {
    attributes[group] = values;
  }
  if (other.length > 0) attributes.other = other;
  attributes.desktop_tags = tags;

  return attributes;
}

/**
 * Build one label per annotation. The per-taxon instance index mirrors the
 * backend import so re-saving an annotation set replaces rather than appends.
 */
export function buildMediaLabelPayload(
  annotations: OrganismAnnotation[],
  source: 'desktop_annotation' | 'desktop_capture' = 'desktop_annotation',
): MediaLabelPayload[] {
  const counters = new Map<string, number>();
  const labels: MediaLabelPayload[] = [];

  for (const annotation of annotations ?? []) {
    const taxon = normalizeTaxonKey(annotation.taxonId || annotation.name);
    if (!taxon) continue;

    const instanceIndex = counters.get(taxon) ?? 0;
    counters.set(taxon, instanceIndex + 1);

    const attributes = parseAnnotationTags(annotation.tags);
    attributes.display_name = annotation.name;

    // `bacteria:presence=false` is the explicit "reviewed as absent" decision.
    // It becomes the label's presence flag and is removed from attributes.
    const group = attributes[taxon];
    const explicitAbsent =
      group && typeof group === 'object' && (group as Record<string, unknown>).presence === false;
    if (group && typeof group === 'object' && 'presence' in (group as Record<string, unknown>)) {
      delete (group as Record<string, unknown>).presence;
    }

    labels.push({
      taxon,
      presence: !explicitAbsent,
      instance_index: instanceIndex,
      attributes,
      confidence:
        typeof annotation.confidence === 'number' && Number.isFinite(annotation.confidence)
          ? annotation.confidence
          : null,
      source,
      review_status: 'confirmed',
      external_ref: annotation.id ? `desktop:${annotation.id}` : null,
    });
  }

  return labels;
}
