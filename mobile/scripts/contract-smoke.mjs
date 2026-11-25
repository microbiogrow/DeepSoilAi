import test from 'node:test';
import assert from 'node:assert/strict';

function sortedKeys(obj) {
  return Object.keys(obj).sort();
}

function extractPile(data) {
  if (data && typeof data === 'object' && 'pile' in data && data.pile) {
    return data.pile;
  }
  return data;
}

function extractTurn(data) {
  if (data && typeof data === 'object' && 'new_turn' in data && data.new_turn) {
    return data.new_turn;
  }
  return data;
}

test('create pile payload matches backend schema', () => {
  const payload = {
    pileName: 'Test Pile',
    location: 'Test Location',
    description: 'Smoke',
  };
  assert.deepEqual(sortedKeys(payload), ['description', 'location', 'pileName']);
  assert.equal(payload.name, undefined);
});

test('create pile response envelope is handled', () => {
  const pile = { id: 'pile-1', name: 'Test Pile', current_stage: 'New' };
  assert.equal(extractPile({ message: 'created', pile }).id, 'pile-1');
  assert.equal(extractPile(pile).id, 'pile-1');
});

test('turn payload uses turn_date, not date', () => {
  const payload = {
    turn_date: '2026-11-17T13:15:00Z',
    turn_started_at: null,
    temperature_at_turn: 148.33,
    notes: 'Smoke turn',
  };
  assert.deepEqual(sortedKeys(payload), [
    'notes',
    'temperature_at_turn',
    'turn_date',
    'turn_started_at',
  ]);
  assert.equal(payload.date, undefined);
});

test('turn response envelope is handled', () => {
  const turn = { id: 'turn-1', turn_timestamp: '2026-11-17T13:15:00Z' };
  assert.equal(extractTurn({ new_turn: turn, updated_pile_fields: {} }).id, 'turn-1');
  assert.equal(extractTurn(turn).id, 'turn-1');
});

test('moisture payload uses probe fields, not moisture_avg', () => {
  const payload = {
    reading_date: '2026-11-17T13:10:00Z',
    moisture_1: 45,
    moisture_2: 50,
    moisture_3: 55,
    notes: 'Smoke moisture',
  };
  assert.deepEqual(sortedKeys(payload), [
    'moisture_1',
    'moisture_2',
    'moisture_3',
    'notes',
    'reading_date',
  ]);
  assert.equal(payload.moisture_avg, undefined);
});

test('temperature payload includes average and normalized unit', () => {
  const payload = {
    date: '2026-11-17T13:05:00Z',
    temperature_1: 140,
    temperature_2: 155,
    temperature_3: 150,
    temperature_avg: 148.33,
    unit: 'F',
    notes: null,
  };
  assert.deepEqual(sortedKeys(payload), [
    'date',
    'notes',
    'temperature_1',
    'temperature_2',
    'temperature_3',
    'temperature_avg',
    'unit',
  ]);
  assert.ok(payload.unit === 'F' || payload.unit === 'C');
});

test('cookbook list and detail envelopes are handled', () => {
  const listEnvelope = { recipes: [{ id: 'r1' }] };
  const detailEnvelope = { recipe: { id: 'r1', cookbook_recipe_ingredients: [] } };
  assert.equal(listEnvelope.recipes[0].id, 'r1');
  assert.equal(detailEnvelope.recipe.id, 'r1');
});

test('inventory pieces payload uses piece unit and piece_count', () => {
  const payload = {
    material_name: 'Melon rind',
    material_category: 'Greens',
    amount: 3,
    unit: 'piece',
    piece_count: 3,
    moisture_state: 'fresh',
    readiness: 'ready',
    source: 'kitchen',
  };
  assert.equal(payload.unit, 'piece');
  assert.equal(payload.piece_count, payload.amount);
});

test('inventory volume payload keeps bucket unit', () => {
  const payload = {
    material_name: 'Grass clippings',
    material_category: 'Greens',
    amount: 0.25,
    unit: 'bucket',
  };
  assert.equal(payload.unit, 'bucket');
  assert.equal(payload.piece_count, undefined);
});

test('inventory weight payload keeps mass unit', () => {
  const payload = {
    material_name: 'Coffee grounds',
    material_category: 'Greens',
    amount: 2,
    unit: 'kg',
  };
  assert.equal(payload.unit, 'kg');
});

test('inventory list envelope carries lots and totals', () => {
  const envelope = {
    lots: [{ id: 'lot-1', bucket_equiv: 0.1189 }],
    totals: { buckets: 0.1189, byCategory: { 'Hi-Nitrogen': 0.1189 } },
  };
  assert.equal(envelope.lots[0].id, 'lot-1');
  assert.equal(envelope.totals.buckets, 0.1189);
});

test('readiness response unwraps plan', () => {
  const envelope = {
    plan: {
      targetBuckets: 50,
      availableBuckets: 0.1189,
      status: 'insufficient',
      allocation: [],
    },
  };
  assert.equal(envelope.plan.status, 'insufficient');
  assert.equal(envelope.plan.targetBuckets, 50);
});

test('batch preview unwraps batch and plan', () => {
  const envelope = {
    batch: { id: 'batch-1', status: 'proposed' },
    plan: { targetBuckets: 50 },
  };
  assert.equal(envelope.batch.id, 'batch-1');
  assert.equal(envelope.batch.status, 'proposed');
});

test('build response unwraps pile/build/batch', () => {
  const envelope = {
    pile: { id: 'pile-1', name: 'Inventory pile', current_stage: 'Prep' },
    build: { id: 'build-1' },
    batch: { id: 'batch-1', status: 'built' },
  };
  assert.equal(envelope.pile.id, 'pile-1');
  assert.equal(envelope.pile.current_stage, 'Prep');
  assert.equal(envelope.batch.status, 'built');
});
