/**
 * React Query key factory — centralized query keys organized by domain.
 * Mirrors the pattern from v1's ApiClient.queryKeys and the web frontend.
 */

export const queryKeys = {
  // ── Auth / User ────────────────────────────────────────────────────────
  user: {
    all: ['user'] as const,
    me: () => [...queryKeys.user.all, 'me'] as const,
    preferences: () => [...queryKeys.user.all, 'preferences'] as const,
    entitlements: () => [...queryKeys.user.all, 'entitlements'] as const,
  },

  // ── Compost Piles ──────────────────────────────────────────────────────
  piles: {
    all: ['piles'] as const,
    list: () => [...queryKeys.piles.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.piles.all, 'detail', id] as const,
    recipe: (pileId: string) => [...queryKeys.piles.all, 'recipe', pileId] as const,
    temperatures: (pileId: string) => [...queryKeys.piles.all, 'temperatures', pileId] as const,
    moisture: (pileId: string) => [...queryKeys.piles.all, 'moisture', pileId] as const,
    turns: (pileId: string) => [...queryKeys.piles.all, 'turns', pileId] as const,
  },

  // ── Cookbook ───────────────────────────────────────────────────────────
  cookbook: {
    all: ['cookbook'] as const,
    list: (params?: Record<string, unknown>) => ['cookbook', 'list', params] as const,
    detail: (id: string) => ['cookbook', 'detail', id] as const,
  },

  // ── Garden Beds ────────────────────────────────────────────────────────
  garden: {
    all: ['garden'] as const,
    list: () => [...queryKeys.garden.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.garden.all, 'detail', id] as const,
  },
  facilities: {
    all: ['facilities'] as const,
    list: () => [...queryKeys.facilities.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.facilities.all, 'detail', id] as const,
  },

  // ── Plantings ──────────────────────────────────────────────────────────
  plantings: {
    all: ['plantings'] as const,
    list: (bedId?: string) => ['plantings', 'list', { bedId }] as const,
    detail: (id: string) => ['plantings', 'detail', id] as const,
  },
  plantSpecies: {
    all: ['plantSpecies'] as const,
    list: () => [...queryKeys.plantSpecies.all, 'list'] as const,
  },
  compostApplications: {
    all: ['compostApplications'] as const,
    list: (bedId: string) => [...queryKeys.compostApplications.all, 'list', bedId] as const,
  },
  plantSets: {
    all: ['plantSets'] as const,
    list: (bedId: string) => [...queryKeys.plantSets.all, 'list', bedId] as const,
  },
  systems: {
    all: ['systems'] as const,
    list: (bedId: string) => [...queryKeys.systems.all, 'list', bedId] as const,
  },
  labs: {
    all: ['labs'] as const,
    list: () => [...queryKeys.labs.all, 'list'] as const,
  },
  assessments: {
    all: ['assessments'] as const,
    list: (sampleId: string) => [...queryKeys.assessments.all, 'list', sampleId] as const,
    detail: (id: string) => [...queryKeys.assessments.all, 'detail', id] as const,
    stats: (id: string) => [...queryKeys.assessments.all, 'stats', id] as const,
    grid: (id: string) => [...queryKeys.assessments.all, 'grid', id] as const,
    nematodeTotals: (id: string) => [...queryKeys.assessments.all, 'nematode', id] as const,
  },
  reports: {
    all: ['reports'] as const,
    sample: (id: string) => [...queryKeys.reports.all, 'sample', id] as const,
  },

  // ── Samples ────────────────────────────────────────────────────────────
  samples: {
    all: ['samples'] as const,
    list: () => [...queryKeys.samples.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.samples.all, 'detail', id] as const,
    custody: (id: string) => [...queryKeys.samples.all, 'custody', id] as const,
    dilutions: (id: string) => [...queryKeys.samples.all, 'dilutions', id] as const,
  },

  // ── Xylo Chat ──────────────────────────────────────────────────────────
  xylo: {
    all: ['xylo'] as const,
    conversations: () => [...queryKeys.xylo.all, 'conversations'] as const,
    messages: (conversationId: string) => ['xylo', 'messages', conversationId] as const,
  },

  // ── Compost Inventory ──────────────────────────────────────────────────
  inventory: {
    all: ['inventory'] as const,
    list: (params?: Record<string, unknown>) => ['inventory', 'list', params ?? {}] as const,
    detail: (id: string) => ['inventory', 'detail', id] as const,
    readiness: (target?: number) => ['inventory', 'readiness', target] as const,
    batches: () => [...queryKeys.inventory.all, 'batches'] as const,
    batch: (id: string) => ['inventory', 'batch', id] as const,
    settings: () => ['inventory', 'settings'] as const,
    definitions: (search?: string) => ['inventory', 'definitions', search] as const,
  },
} as const;
