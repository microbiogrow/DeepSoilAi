import { buildMediaLabelPayload, normalizeTaxonKey, parseAnnotationTags } from '../label-mapping';

describe('normalizeTaxonKey', () => {
  it.each([
    ['Bacteria', 'bacteria'],
    ['Fungi', 'fungi'],
    ['Actinomycetes', 'actinobacteria'],
    ['actino', 'actinobacteria'],
    ['Amoebae', 'amoebae'],
    ['  Ciliates ', 'ciliates'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeTaxonKey(input)).toBe(expected);
  });

  it('returns empty for blank input', () => {
    expect(normalizeTaxonKey('')).toBe('');
    expect(normalizeTaxonKey('   ')).toBe('');
  });
});

describe('parseAnnotationTags', () => {
  it('parses bacteria morphology flags', () => {
    const attrs = parseAnnotationTags(['user-selected', 'bacteria:bacillus', 'bacteria:cocci']);
    expect(attrs.bacteria).toEqual({ bacillus: true, cocci: true });
  });

  it('parses fungi measurements with unit suffixes', () => {
    const attrs = parseAnnotationTags([
      'fungi:diameter=12um',
      'fungi:length=230um',
      'fungi:color=brown',
      'fungi:septate',
      'fungi:septate_ratio=100%',
    ]);
    expect(attrs.fungi).toEqual({
      diameter_um: 12,
      length_um: 230,
      color: 'brown',
      septate: true,
      septate_ratio_pct: 100,
    });
  });

  it('keeps ratio-like values as strings', () => {
    const attrs = parseAnnotationTags(['amoebae:ratio=1:0']);
    expect(attrs.amoebae).toEqual({ ratio: '1:0' });
  });
});

describe('buildMediaLabelPayload', () => {
  it('assigns per-taxon instance indices and desktop external refs', () => {
    const labels = buildMediaLabelPayload([
      { id: 'a1', taxonId: 'Bacteria', name: 'Bacteria', confidence: 0.9, tags: ['bacteria:bacillus'] },
      { id: 'a2', taxonId: 'Fungi', name: 'Fungi', tags: ['fungi:septate'] },
      { id: 'a3', taxonId: 'Fungi', name: 'Fungi', tags: ['fungi:count=1'] },
    ]);

    expect(labels).toHaveLength(3);
    expect(labels[0]).toMatchObject({
      taxon: 'bacteria',
      instance_index: 0,
      confidence: 0.9,
      source: 'desktop_annotation',
      review_status: 'confirmed',
      external_ref: 'desktop:a1',
    });
    expect(labels[1]).toMatchObject({ taxon: 'fungi', instance_index: 0, external_ref: 'desktop:a2' });
    expect(labels[2]).toMatchObject({ taxon: 'fungi', instance_index: 1, external_ref: 'desktop:a3' });
  });

  it('skips annotations without a usable taxon', () => {
    const labels = buildMediaLabelPayload([{ id: 'x', taxonId: '', name: '   ' }]);
    expect(labels).toEqual([]);
  });

  it('supports capture-time labels', () => {
    const labels = buildMediaLabelPayload(
      [{ taxonId: 'Bacteria', name: 'Bacteria' }],
      'desktop_capture',
    );
    expect(labels[0].source).toBe('desktop_capture');
    expect(labels[0].external_ref).toBeNull();
  });

  it('maps bacteria counts into attributes', () => {
    const labels = buildMediaLabelPayload([
      { id: 'b1', taxonId: 'bacteria', name: 'Bacteria', tags: ['bacteria:count=37'] },
      { id: 'f1', taxonId: 'flagellates', name: 'Flagellates', tags: ['flagellates:count=3'] },
    ]);

    expect(labels[0].presence).toBe(true);
    expect(labels[0].attributes).toMatchObject({
      bacteria: { count: 37 },
      display_name: 'Bacteria',
    });
    expect(labels[1].attributes).toMatchObject({ flagellates: { count: 3 } });
  });

  it('turns bacteria:presence=false into an explicit absence label', () => {
    const labels = buildMediaLabelPayload([
      { id: 'b1', taxonId: 'bacteria', name: 'Bacteria', tags: ['bacteria:presence=false'] },
    ]);

    expect(labels).toHaveLength(1);
    expect(labels[0].presence).toBe(false);
    // The presence marker is not duplicated into attributes.
    expect(labels[0].attributes.bacteria ?? {}).not.toHaveProperty('presence');
  });
});
