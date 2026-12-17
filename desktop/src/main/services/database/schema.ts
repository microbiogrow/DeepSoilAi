// All CREATE TABLE DDL extracted from the monolithic database.ts.
// Pure data — no logic, no callbacks.

import Database from 'better-sqlite3';

export function applySchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS samples (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      organization_id TEXT,
      farm_id TEXT,
      project_id TEXT,
      field_id TEXT,
      plot_id TEXT,
      facility_id TEXT,
      bed_id TEXT,
      planting_id TEXT,
      pile_id TEXT,
      site_id TEXT,
      device_id TEXT,
      name TEXT NOT NULL,
      description TEXT,
      location TEXT,
      latitude REAL,
      longitude REAL,
      gps_accuracy_m REAL,
      gps_altitude_m REAL,
      gps_captured_at TEXT,
      gps_capture_source TEXT,
      gps_capture_device TEXT,
      collected_by_user_id TEXT,
      collected_by_name TEXT,
      collected_by_kind TEXT,
      collected_at TEXT,
      location_status TEXT,
      location_key TEXT,
      location_id TEXT,
      owner_lab_id TEXT,
      source_system TEXT,
      collection_date TEXT NOT NULL,
      sample_type TEXT NOT NULL DEFAULT 'soil',
      status TEXT,
      lab_status TEXT,
      processing_lab_id TEXT,
      lab_received_at TEXT,
      desktop_session_id TEXT,
      version INTEGER,
      sync_status TEXT,
      last_synced_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS slides (
      id TEXT PRIMARY KEY,
      sample_id TEXT NOT NULL,
      name TEXT NOT NULL,
      slide_number INTEGER NOT NULL,
      description TEXT,
      dilution_id TEXT,
      version INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (sample_id) REFERENCES samples (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS frames (
      id TEXT PRIMARY KEY,
      slide_id TEXT NOT NULL,
      gridPosition TEXT NOT NULL,
      depth_level INTEGER NOT NULL,
      image_number INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      file_type TEXT NOT NULL CHECK (file_type IN ('image', 'video')),
      metadata TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS media_files (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      filePath TEXT NOT NULL,
      fileType TEXT NOT NULL CHECK (fileType IN ('image', 'video')),
      fileSize INTEGER NOT NULL,
      timestamp TEXT NOT NULL,
      metadata TEXT,
      sampleId TEXT NOT NULL,
      slideId TEXT NOT NULL,
      gridPosition TEXT NOT NULL,
      depthLevel INTEGER NOT NULL,
      mediaNumber INTEGER NOT NULL,
      organisms TEXT,
      cloud_bucket TEXT,
      cloud_path TEXT,
      cloud_media_id TEXT,
      upload_status TEXT DEFAULT 'local',
      upload_error TEXT,
      uploaded_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (sampleId) REFERENCES samples (id) ON DELETE CASCADE,
      FOREIGN KEY (slideId) REFERENCES slides (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analysis (
      id TEXT PRIMARY KEY,
      frame_id TEXT NOT NULL,
      analysis_type TEXT NOT NULL CHECK (analysis_type IN ('soil_composition', 'microorganism_count', 'nutrient_analysis')),
      results TEXT NOT NULL,
      confidence_score REAL NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (frame_id) REFERENCES frames (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS organism_annotations (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL,
      taxon_id TEXT NOT NULL,
      name TEXT NOT NULL,
      confidence REAL,
      tags TEXT,
      sync_status TEXT NOT NULL DEFAULT 'local',
      sync_error TEXT,
      synced_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (media_id) REFERENCES media_files (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS microscope_settings (
      id TEXT PRIMARY KEY,
      media_id TEXT NOT NULL UNIQUE,
      objective TEXT,
      tube_mag REAL,
      total_mag REAL,
      exposure_ms INTEGER,
      gain REAL,
      white_balance TEXT,
      illumination TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (media_id) REFERENCES media_files (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS slide_defaults (
      id TEXT PRIMARY KEY,
      slide_id TEXT NOT NULL UNIQUE,
      objective TEXT,
      total_mag REAL,
      camera_resolution TEXT,
      notes TEXT,
      eyepiece_factor TEXT,
      camera_model TEXT,
      microscope_model TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (slide_id) REFERENCES slides (id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS equipment_assignments (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('sample','slide','frame','media')),
      entity_id TEXT NOT NULL UNIQUE,
      equipment_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_state (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op TEXT NOT NULL CHECK (op IN ('created','updated','deleted')),
      type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      ts TEXT NOT NULL,
      payload TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      op TEXT NOT NULL CHECK (op IN ('created','updated','deleted')),
      type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      payload TEXT,
      version INTEGER,
      updated_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','error','conflict')),
      last_error TEXT,
      retries INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      client_version INTEGER,
      server_version INTEGER,
      message TEXT,
      payload TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_upload_outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      media_file_id TEXT NOT NULL,
      local_file_path TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      checksum TEXT,
      bucket TEXT NOT NULL,
      cloud_path TEXT NOT NULL,
      sample_id TEXT,
      slide_id TEXT,
      grid_position TEXT,
      depth_level INTEGER,
      media_number INTEGER,
      metadata_json TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','uploading','uploaded','linking','synced','failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      last_attempt_at TEXT,
      next_attempt_at TEXT,
      cloud_media_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Indexes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_samples_user_id ON samples (user_id);
    CREATE INDEX IF NOT EXISTS idx_samples_org_farm ON samples (organization_id, farm_id);
    CREATE INDEX IF NOT EXISTS idx_slides_sample_id ON slides (sample_id);
    CREATE INDEX IF NOT EXISTS idx_frames_slide_id ON frames (slide_id);
    CREATE INDEX IF NOT EXISTS idx_frames_grid_position ON frames (gridPosition, depth_level);
    CREATE INDEX IF NOT EXISTS idx_media_files_sample_slide ON media_files (sampleId, slideId);
    CREATE INDEX IF NOT EXISTS idx_media_files_grid_position ON media_files (gridPosition, depthLevel);
    CREATE INDEX IF NOT EXISTS idx_analysis_frame_id ON analysis (frame_id);
    CREATE INDEX IF NOT EXISTS idx_analysis_type ON analysis (analysis_type);
    CREATE INDEX IF NOT EXISTS idx_org_annotations_media_id ON organism_annotations (media_id);
    CREATE INDEX IF NOT EXISTS idx_microscope_settings_media_id ON microscope_settings (media_id);
    CREATE INDEX IF NOT EXISTS idx_slide_defaults_slide_id ON slide_defaults (slide_id);
    CREATE INDEX IF NOT EXISTS idx_media_upload_outbox_status ON media_upload_outbox (status, retry_count);
  `);
}
