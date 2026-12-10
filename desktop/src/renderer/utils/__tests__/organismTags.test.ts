import {
  annotationsToChips,
  applyChipsToAnnotations,
  chipsToAnnotations,
  normalizeOrganismKey,
} from '../organismTags';

describe('normalizeOrganismKey', () => {
  it.each([
    ['Bacteria', 'bacteria'],
    ['Actinomycetes', 'actinobacteria'],
    ['  Ciliates ', 'ciliates'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeOrganismKey(input)).toBe(expected);
  });
});

describe('annotationsToChips', () => {
  it('tags bacteria by default even with no annotations', () => {
    const chips = annotationsToChips([]);
    const bacteria = chips.find((chip) => chip.taxon === 'bacteria');
    expect(bacteria?.presence).toBe(true);
    expect(bacteria?.count).toBe('');
  });

  it('reads counts and an explicit absence from tags', () => {
    const chips = annotationsToChips([
      { id: 'a1', taxonId: 'bacteria', name: 'Bacteria', tags: ['bacteria:count=12'] },
      { id: 'a2', taxonId: 'fungi', name: 'Fungi', tags: ['fungi:presence=false'] },
    ]);

    const byTaxon = Object.fromEntries(chips.map((chip) => [chip.taxon, chip]));
    expect(byTaxon.bacteria.count).toBe('12');
    expect(byTaxon.bacteria.presence).toBe(true);
    expect(byTaxon.fungi.presence).toBe(false);
  });

  it('keeps non-canonical taxa editable', () => {
    const chips = annotationsToChips([
      { id: 'a1', taxonId: 'diatoms', name: 'Diatoms', tags: ['diatoms:count=4'] },
    ]);
    const diatoms = chips.find((chip) => chip.taxon === 'diatoms');
    expect(diatoms?.count).toBe('4');
  });
});

describe('chipsToAnnotations', () => {
  it('writes counts for tagged organisms and drops untagged non-bacteria', () => {
    const chips = annotationsToChips([]).map((chip) => {
      if (chip.taxon === 'bacteria') return { ...chip, count: '20' };
      if (chip.taxon === 'flagellates') return { ...chip, presence: true, count: '2' };
      return chip;
    });

    const annotations = chipsToAnnotations(chips);
    const bacteria = annotations.find((a) => a.taxonId === 'bacteria');
    const flagellates = annotations.find((a) => a.taxonId === 'flagellates');

    expect(bacteria?.tags).toContain('bacteria:count=20');
    expect(flagellates?.tags).toContain('flagellates:count=2');
    expect(annotations.some((a) => a.taxonId === 'fungi')).toBe(false);
    expect(annotations.every((a) => Boolean(a.id))).toBe(true);
  });

  it('records an explicit absence when bacteria is unticked', () => {
    const chips = annotationsToChips([]).map((chip) =>
      chip.taxon === 'bacteria' ? { ...chip, presence: false, count: '' } : chip,
    );

    const annotations = chipsToAnnotations(chips);
    expect(annotations).toHaveLength(1);
    expect(annotations[0].tags).toEqual(['bacteria:presence=false']);
  });
});

describe('applyChipsToAnnotations', () => {
  it('merges batch chips into an image without losing morphology tags', () => {
    const existing = [
      {
        id: 'a1',
        taxonId: 'bacteria',
        name: 'Bacteria',
        tags: ['bacteria:cocci', 'bacteria:count=5'],
      },
      { id: 'a2', taxonId: 'fungi', name: 'Fungi', tags: ['fungi:septate'] },
    ];

    const batch = annotationsToChips([]).map((chip) =>
      chip.taxon === 'flagellates' ? { ...chip, presence: true, count: '3' } : chip,
    );

    const merged = applyChipsToAnnotations(existing, batch);
    const bacteria = merged.find((a) => a.taxonId === 'bacteria');
    const fungi = merged.find((a) => a.taxonId === 'fungi');
    const flagellates = merged.find((a) => a.taxonId === 'flagellates');

    expect(bacteria?.tags).toContain('bacteria:cocci');
    // Untouched taxa survive a batch apply.
    expect(fungi?.tags).toContain('fungi:septate');
    expect(flagellates?.tags).toContain('flagellates:count=3');
  });

  it('removes a chip that is turned off', () => {
    const existing = [
      { id: 'a1', taxonId: 'fungi', name: 'Fungi', tags: ['fungi:count=1'] },
    ];
    const batch = annotationsToChips([]).map((chip) =>
      chip.taxon === 'fungi' ? { ...chip, presence: false } : chip,
    );

    const merged = applyChipsToAnnotations(existing, batch, ['fungi']);
    expect(merged.some((a) => a.taxonId === 'fungi')).toBe(false);
  });
});
