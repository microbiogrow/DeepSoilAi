// Backward-compatible migrations extracted from the monolithic database.ts.
// Each migration checks if a column exists before adding it.

import Database from 'better-sqlite3';

function hasColumn(db: Database.Database, table: string, column: string): boolean {
  const rows = db.pragma(`table_info(${table})`) as Array<{ name: string }>;
  return rows.some((r) => r.name === column);
}

function ensureColumn(db: Database.Database, table: string, column: string, ddl: string): void {
  if (!hasColumn(db, table, column)) {
    console.log(`Adding ${column} column to ${table}...`);
    db.exec(ddl);
  }
}

export function runMigrations(db: Database.Database): void {
  // --- Samples table ---
  if (!hasColumn(db, 'samples', 'sample_type')) {
    db.exec("ALTER TABLE samples ADD COLUMN sample_type TEXT NOT NULL DEFAULT 'soil'");
  }
  ensureColumn(db, 'samples', 'organization_id', 'ALTER TABLE samples ADD COLUMN organization_id TEXT');
  ensureColumn(db, 'samples', 'farm_id', 'ALTER TABLE samples ADD COLUMN farm_id TEXT');
  ensureColumn(db, 'samples', 'project_id', 'ALTER TABLE samples ADD COLUMN project_id TEXT');
  ensureColumn(db, 'samples', 'field_id', 'ALTER TABLE samples ADD COLUMN field_id TEXT');
  ensureColumn(db, 'samples', 'plot_id', 'ALTER TABLE samples ADD COLUMN plot_id TEXT');
  ensureColumn(db, 'samples', 'facility_id', 'ALTER TABLE samples ADD COLUMN facility_id TEXT');
  ensureColumn(db, 'samples', 'bed_id', 'ALTER TABLE samples ADD COLUMN bed_id TEXT');
  ensureColumn(db, 'samples', 'planting_id', 'ALTER TABLE samples ADD COLUMN planting_id TEXT');
  ensureColumn(db, 'samples', 'pile_id', 'ALTER TABLE samples ADD COLUMN pile_id TEXT');
  ensureColumn(db, 'samples', 'site_id', 'ALTER TABLE samples ADD COLUMN site_id TEXT');
  ensureColumn(db, 'samples', 'device_id', 'ALTER TABLE samples ADD COLUMN device_id TEXT');
  ensureColumn(db, 'samples', 'status', 'ALTER TABLE samples ADD COLUMN status TEXT');
  ensureColumn(db, 'samples', 'lab_status', 'ALTER TABLE samples ADD COLUMN lab_status TEXT');
  ensureColumn(db, 'samples', 'processing_lab_id', 'ALTER TABLE samples ADD COLUMN processing_lab_id TEXT');
  ensureColumn(db, 'samples', 'lab_received_at', 'ALTER TABLE samples ADD COLUMN lab_received_at TEXT');
  ensureColumn(db, 'samples', 'desktop_session_id', 'ALTER TABLE samples ADD COLUMN desktop_session_id TEXT');
  ensureColumn(db, 'samples', 'version', 'ALTER TABLE samples ADD COLUMN version INTEGER');
  ensureColumn(db, 'samples', 'sync_status', 'ALTER TABLE samples ADD COLUMN sync_status TEXT');
  ensureColumn(db, 'samples', 'last_synced_at', 'ALTER TABLE samples ADD COLUMN last_synced_at TEXT');
  ensureColumn(db, 'samples', 'latitude', 'ALTER TABLE samples ADD COLUMN latitude REAL');
  ensureColumn(db, 'samples', 'longitude', 'ALTER TABLE samples ADD COLUMN longitude REAL');
  ensureColumn(db, 'samples', 'gps_accuracy_m', 'ALTER TABLE samples ADD COLUMN gps_accuracy_m REAL');
  ensureColumn(db, 'samples', 'gps_altitude_m', 'ALTER TABLE samples ADD COLUMN gps_altitude_m REAL');
  ensureColumn(db, 'samples', 'gps_captured_at', 'ALTER TABLE samples ADD COLUMN gps_captured_at TEXT');
  ensureColumn(db, 'samples', 'gps_capture_source', 'ALTER TABLE samples ADD COLUMN gps_capture_source TEXT');
  ensureColumn(db, 'samples', 'gps_capture_device', 'ALTER TABLE samples ADD COLUMN gps_capture_device TEXT');
  ensureColumn(db, 'samples', 'collected_by_user_id', 'ALTER TABLE samples ADD COLUMN collected_by_user_id TEXT');
  ensureColumn(db, 'samples', 'collected_by_name', 'ALTER TABLE samples ADD COLUMN collected_by_name TEXT');
  ensureColumn(db, 'samples', 'collected_by_kind', 'ALTER TABLE samples ADD COLUMN collected_by_kind TEXT');
  ensureColumn(db, 'samples', 'collected_at', 'ALTER TABLE samples ADD COLUMN collected_at TEXT');
  ensureColumn(db, 'samples', 'location_status', 'ALTER TABLE samples ADD COLUMN location_status TEXT');
  ensureColumn(db, 'samples', 'location_key', 'ALTER TABLE samples ADD COLUMN location_key TEXT');
  ensureColumn(db, 'samples', 'location_id', 'ALTER TABLE samples ADD COLUMN location_id TEXT');
  ensureColumn(db, 'samples', 'owner_lab_id', 'ALTER TABLE samples ADD COLUMN owner_lab_id TEXT');
  ensureColumn(db, 'samples', 'source_system', 'ALTER TABLE samples ADD COLUMN source_system TEXT');

  // --- Frames: gridPosition migration ---
  if (!hasColumn(db, 'frames', 'gridPosition') && hasColumn(db, 'frames', 'frame_x')) {
    console.log('Migrating frames table to use gridPosition...');
    db.exec('ALTER TABLE frames ADD COLUMN gridPosition TEXT');

    const rows = db.prepare('SELECT id, frame_x, frame_y FROM frames WHERE gridPosition IS NULL').all() as Array<{
      id: string; frame_x: number; frame_y: number;
    }>;
    const update = db.prepare('UPDATE frames SET gridPosition = ? WHERE id = ?');
    for (const row of rows) {
      const rowLetter = String.fromCharCode(64 + row.frame_y);
      update.run(`${rowLetter}${row.frame_x}`, row.id);
    }
  }

  // --- Slides: version column ---
  ensureColumn(db, 'slides', 'version', 'ALTER TABLE slides ADD COLUMN version INTEGER');

  // --- Slides: dilution link ---
  ensureColumn(db, 'slides', 'dilution_id', 'ALTER TABLE slides ADD COLUMN dilution_id TEXT');

  // --- Slides: name migration ---
  if (!hasColumn(db, 'slides', 'name')) {
    db.exec("ALTER TABLE slides ADD COLUMN name TEXT NOT NULL DEFAULT 'Slide'");
  } else {
    // Fix any NULL names
    const nullNames = db.prepare("SELECT id, slide_number FROM slides WHERE name IS NULL OR name = ''").all() as Array<{
      id: string; slide_number: number;
    }>;
    if (nullNames.length > 0) {
      console.log(`Fixing ${nullNames.length} slides with NULL names`);
      const update = db.prepare('UPDATE slides SET name = ? WHERE id = ?');
      for (const row of nullNames) {
        update.run(`Slide ${row.slide_number}`, row.id);
      }
    }
  }

  // --- Media files: organisms column ---
  if (hasColumn(db, 'media_files', 'id') && !hasColumn(db, 'media_files', 'organisms')) {
    db.exec('ALTER TABLE media_files ADD COLUMN organisms TEXT');
  }

  // --- Media files: cloud upload state ---
  ensureColumn(db, 'media_files', 'cloud_bucket', 'ALTER TABLE media_files ADD COLUMN cloud_bucket TEXT');
  ensureColumn(db, 'media_files', 'cloud_path', 'ALTER TABLE media_files ADD COLUMN cloud_path TEXT');
  ensureColumn(db, 'media_files', 'cloud_media_id', 'ALTER TABLE media_files ADD COLUMN cloud_media_id TEXT');
  ensureColumn(db, 'media_files', 'upload_status', "ALTER TABLE media_files ADD COLUMN upload_status TEXT DEFAULT 'local'");
  ensureColumn(db, 'media_files', 'upload_error', 'ALTER TABLE media_files ADD COLUMN upload_error TEXT');
  ensureColumn(db, 'media_files', 'uploaded_at', 'ALTER TABLE media_files ADD COLUMN uploaded_at TEXT');

  // --- Organism annotations: cloud label sync state ---
  ensureColumn(
    db,
    'organism_annotations',
    'sync_status',
    "ALTER TABLE organism_annotations ADD COLUMN sync_status TEXT NOT NULL DEFAULT 'local'",
  );
  ensureColumn(db, 'organism_annotations', 'sync_error', 'ALTER TABLE organism_annotations ADD COLUMN sync_error TEXT');
  ensureColumn(db, 'organism_annotations', 'synced_at', 'ALTER TABLE organism_annotations ADD COLUMN synced_at TEXT');

  // --- Media upload outbox: retry scheduling + linked cloud id ---
  ensureColumn(db, 'media_upload_outbox', 'next_attempt_at', 'ALTER TABLE media_upload_outbox ADD COLUMN next_attempt_at TEXT');
  ensureColumn(db, 'media_upload_outbox', 'cloud_media_id', 'ALTER TABLE media_upload_outbox ADD COLUMN cloud_media_id TEXT');

  // Keep one outbox row per media file before enforcing uniqueness.
  db.exec(`
    DELETE FROM media_upload_outbox
    WHERE id NOT IN (
      SELECT MIN(id) FROM media_upload_outbox GROUP BY media_file_id
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_media_upload_outbox_media
      ON media_upload_outbox (media_file_id);
    CREATE INDEX IF NOT EXISTS idx_org_annotations_sync
      ON organism_annotations (sync_status);
  `);
}
