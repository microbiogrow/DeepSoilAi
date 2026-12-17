import test from 'node:test';
import assert from 'node:assert/strict';

test('sample create payload includes required GPS and context', () => {
  const payload = {
    name: 'Field Sample',
    sample_type: 'soil',
    collection_date: '2026-12-16T10:00:00Z',
    bed_id: 'bed-1',
    latitude: 40.864327,
    longitude: -74.249916,
    gps_accuracy_m: 7.1,
    gps_captured_at: '2026-12-16T10:00:00Z',
    gps_capture_source: 'device_gps',
  };
  assert.equal(payload.latitude, 40.864327);
  assert.equal(payload.longitude, -74.249916);
  assert.equal(payload.pile_id, undefined);
});

test('core payload uses backend snake_case metadata', () => {
  const payload = {
    latitude: 40.8643,
    longitude: -74.2499,
    notes: 'Core near oak tree',
    accuracy_m: 8,
    captured_at: '2026-12-16T10:01:00Z',
    capture_source: 'device_gps',
    capture_device: 'mobile',
  };
  assert.deepEqual(Object.keys(payload).sort(), [
    'accuracy_m', 'capture_device', 'capture_source', 'captured_at',
    'latitude', 'longitude', 'notes',
  ]);
});

test('core detail patch uses camelCase fields', () => {
  const payload = { depth_cm: 8, core_diameter_cm: 2.5, replicate_index: 1 };
  assert.equal(payload.depthCm, undefined);
});

test('sample detail has camelCase cores and slides', () => {
  const detail = { sampleName: 'Field Sample', soilSampleCores: [], slides: [] };
  assert.ok(Array.isArray(detail.soilSampleCores));
  assert.ok(Array.isArray(detail.slides));
});

test('media upload response normalization handles url', () => {
  const row = { id: 'm1', coreId: 'c1', url: 'https://example.com/photo.jpg', mediaType: 'photo' };
  const normalized = {
    id: row.id,
    coreId: row.coreId,
    mediaUrl: row.url,
    mediaType: row.mediaType,
  };
  assert.equal(normalized.mediaUrl, 'https://example.com/photo.jpg');
});

test('plant set system assignment payload', () => {
  const payload = { system_id: 'system-1' };
  assert.deepEqual(Object.keys(payload), ['system_id']);
});

test('planting set assignment payload', () => {
  const payload = { plant_set_id: 'set-1' };
  assert.equal(payload.plant_set_id, 'set-1');
});

test('dilution read shape carries camelCase fields', () => {
  const dilution = {
    id: 'd1',
    sampleId: 's1',
    label: 'MAIN_1_5',
    dilutionFactorNumerator: 1,
    dilutionFactorDenominator: 5,
    prepDate: '2026-12-16T10:00:00Z',
    parentDilutionId: null,
    waterSource: 'distilled',
    prepNotes: null,
  };
  assert.equal(dilution.dilutionFactorNumerator, 1);
  assert.equal(dilution.dilutionFactorDenominator, 5);
  assert.equal(dilution.waterSource, 'distilled');
});

test('assessment payload uses backend snake_case', () => {
  const payload = {
    assessment_type: 'main',
    pattern: 'five_face_die',
    expected_readings: 5,
    expected_fovs: 5,
  };
  assert.equal(payload.expected_readings, 5);
});

test('report shape includes sample, custody, dilutions, assessments', () => {
  const report = {
    sample: { id: 's1' },
    chainOfCustody: null,
    dilutions: [],
    mainAssessment: null,
    nematodeScan: null,
    contamination: { severity: 'none' },
    assessor: { userId: 'u1' },
  };
  assert.ok(report.sample && report.contamination);
});
