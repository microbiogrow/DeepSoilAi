/**
 * Canonical organism tag chips for the desktop tagging UI.
 *
 * Desktop annotations stay in the existing local shape: one row per organism
 * with `taxonId`, `name`, and free-form `tags`. Counts and the explicit
 * "reviewed as absent" decision are encoded in tags (`<taxon>:count=42`,
 * `bacteria:presence=false`), which the label mapper already parses into
 * `attributes.<taxon>.count` with no schema change.
 */

import type { OrganismAnnotation } from '../../shared/types/metadata';

export interface CanonicalOrganism {
  taxon: string;
  label: string;
}

export const ORGANISM_TAGS: CanonicalOrganism[] = [
  { taxon: 'bacteria', label: 'Bacteria' },
  { taxon: 'fungi', label: 'Fungi' },
  { taxon: 'actinobacteria', label: 'Actinobacteria' },
  { taxon: 'oomycete', label: 'Oomycete' },
  { taxon: 'amoebae', label: 'Amoebae' },
  { taxon: 'ciliates', label: 'Ciliates' },
  { taxon: 'flagellates', label: 'Flagellates' },
  { taxon: 'nematodes', label: 'Nematodes' },
  { taxon: 'rotifers', label: 'Rotifers' },
  { taxon: 'tardigrades', label: 'Tardigrades' },
];

const CANONICAL_BY_TAXON = new Map(ORGANISM_TAGS.map((entry) => [entry.taxon, entry]));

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
  rotifers: 'rotifers',
  rotifer: 'rotifers',
  tardigrades: 'tardigrades',
  tardigrade: 'tardigrades',
};

export function normalizeOrganismKey(raw: string): string {
  const cleaned = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
  if (!cleaned) return '';
  return TAXON_ALIASES[cleaned] ?? cleaned;
}

export function labelForTaxon(taxon: string): string {
  return CANONICAL_BY_TAXON.get(taxon)?.label ?? taxon.replace(/_/g, ' ');
}

export interface OrganismDraftChip {
  taxon: string;
  label: string;
  presence: boolean;
  count: string;
  /** Morphology tags from the original annotation (count/presence stripped). */
  extraTags: string[];
  confidence?: number;
  annotationId?: string;
}

function countFromTags(tags: string[], taxon: string): string {
  for (const tag of tags) {
    const [rawKey, rest] = tag.split(/:(.+)/);
    if (!rest) continue;
    if (normalizeOrganismKey(rawKey) !== taxon) continue;
    const [key, value] = rest.split('=');
    if (key && key.trim() === 'count' && value != null && value.trim() !== '') {
      return value.trim();
    }
  }
  return '';
}

function presenceFromTags(tags: string[], taxon: string): boolean {
  for (const tag of tags) {
    const [rawKey, rest] = tag.split(/:(.+)/);
    if (!rest) continue;
    if (normalizeOrganismKey(rawKey) !== taxon) continue;
    if (rest.trim() === 'presence=false') return false;
  }
  return true;
}

function stripCountAndPresence(tags: string[], taxon: string): string[] {
  return tags.filter((tag) => {
    const [rawKey, rest] = tag.split(/:(.+)/);
    if (!rest) return true;
    if (normalizeOrganismKey(rawKey) !== taxon) return true;
    const trimmed = rest.trim();
    if (trimmed.startsWith('count=')) return false;
    if (trimmed === 'presence=false' || trimmed === 'presence=true') return false;
    return true;
  });
}

/**
 * Builds the editable chip set for one image. Bacteria is present by default
 * (unless an explicit presence=false tag exists); non-canonical taxa are kept
 * so imported/legacy annotations stay visible and editable.
 */
export function annotationsToChips(annotations: OrganismAnnotation[]): OrganismDraftChip[] {
  const byTaxon = new Map<string, OrganismDraftChip>();

  for (const annotation of annotations ?? []) {
    const taxon = normalizeOrganismKey(annotation.taxonId || annotation.name);
    if (!taxon) continue;
    if (byTaxon.has(taxon)) continue;

    const tags = annotation.tags ?? [];
    byTaxon.set(taxon, {
      taxon,
      label: labelForTaxon(taxon),
      presence: presenceFromTags(tags, taxon),
      count: countFromTags(tags, taxon),
      extraTags: stripCountAndPresence(tags, taxon),
      confidence: annotation.confidence,
      annotationId: annotation.id,
    });
  }

  const chips: OrganismDraftChip[] = ORGANISM_TAGS.map(({ taxon, label }) => {
    const existing = byTaxon.get(taxon);
    if (existing) return existing;
    const isBacteria = taxon === 'bacteria';
    return {
      taxon,
      label,
      presence: isBacteria,
      // Non-bacteria chips start at a count of 1 once selected.
      count: isBacteria ? '' : '',
      extraTags: [],
      confidence: undefined,
      annotationId: undefined,
    };
  });

  for (const [taxon, chip] of byTaxon) {
    if (CANONICAL_BY_TAXON.has(taxon)) continue;
    chips.push(chip);
  }

  return chips;
}

/**
 * Converts chips back to desktop annotations. Non-bacteria chips that are off
 * are dropped (removal); bacteria that is off keeps an explicit
 * `bacteria:presence=false` tag so the cloud row records "reviewed absent".
 */
export function chipsToAnnotations(chips: OrganismDraftChip[]): OrganismAnnotation[] {
  const annotations: OrganismAnnotation[] = [];

  for (const chip of chips) {
    const isBacteria = chip.taxon === 'bacteria';
    if (!chip.presence && !isBacteria) continue;

    const tags = [...chip.extraTags];
    if (!chip.presence && isBacteria) {
      tags.push('bacteria:presence=false');
    } else {
      const trimmed = chip.count.trim();
      if (trimmed !== '') tags.push(`${chip.taxon}:count=${trimmed}`);
    }

    annotations.push({
      id:
        chip.annotationId ??
        `org-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
      taxonId: chip.taxon,
      name: chip.label,
      confidence: chip.confidence,
      tags,
    });
  }

  return annotations;
}

/**
 * Applies a batch chip set to an existing image.
 *
 * Only chips that are ON are merged (add/edit); existing morphology tags are
 * preserved and counts are overwritten. Nothing is removed unless the taxon is
 * listed in `removeTaxa`, so applying a batch never silently wipes a tag the
 * reviewer did not touch. Bacteria turned off is recorded as an explicit
 * `presence=false` decision.
 */
export function applyChipsToAnnotations(
  existing: OrganismAnnotation[],
  batchChips: OrganismDraftChip[],
  removeTaxa: string[] = [],
): OrganismAnnotation[] {
  const current = annotationsToChips(existing);
  const byTaxon = new Map(current.map((chip) => [chip.taxon, chip]));

  for (const taxon of removeTaxa) {
    const existingChip = byTaxon.get(taxon);
    if (taxon === 'bacteria') {
      byTaxon.set(taxon, {
        ...(existingChip ?? {
          taxon,
          label: labelForTaxon(taxon),
          count: '',
          extraTags: [],
        }),
        presence: false,
        count: '',
      });
    } else {
      byTaxon.delete(taxon);
    }
  }

  for (const chip of batchChips) {
    if (!chip.presence) continue;
    const existingChip = byTaxon.get(chip.taxon);
    byTaxon.set(chip.taxon, {
      ...(existingChip ?? chip),
      presence: true,
      count: chip.count,
      // Keep any morphology tags the image already had for this taxon.
      extraTags: existingChip?.extraTags ?? [],
    });
  }

  return chipsToAnnotations(Array.from(byTaxon.values()));
}
