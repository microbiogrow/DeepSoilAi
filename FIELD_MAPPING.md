# Desktop ↔ Cloud Field Mapping Reference

This document explains how fields are mapped between the Desktop Electron app (SQLite) and the Cloud backend (Supabase PostgreSQL).

## Overview

The Desktop app and Cloud backend evolved separately, resulting in different field names for the same concepts. The sync mechanism automatically translates between these naming conventions.

## Core Principles

1. **UUIDs Everywhere**: Both systems now use UUID format for all IDs (previously desktop used text-based IDs)
2. **Top-Level Columns**: Desktop-specific fields (depth_level, image_number) are stored as indexed columns in the cloud, NOT in metadata JSONB
3. **Single Source of Truth**: Each field has ONE authoritative location (not duplicated in metadata)

---

## Samples Table

| Concept | Desktop SQLite | Cloud Supabase | Sync Behavior |
|---------|---------------|----------------|---------------|
| Primary Key | `id` (TEXT → UUID) | `id` (UUID) | ✅ Direct mapping |
| User ID | `user_id` (TEXT → UUID) | `user_id` (UUID) | ✅ Direct mapping |
| Sample Name | `name` (TEXT) | `name` (VARCHAR) | ✅ Direct mapping |
| Description | `description` (TEXT) | `description` (TEXT) | ✅ Direct mapping |
| Collection Date | `collection_date` (TEXT ISO) | `collection_date` (TIMESTAMPTZ) | ⚠️ Format conversion |
| Sample Type | `sample_type` (TEXT) | `sample_type` (VARCHAR) | ✅ Direct mapping |
| GPS Location | `location` (TEXT: "lat,lon") | Parsed into `sample_cores` table | ⚠️ Requires parsing |
| Status | `status` (TEXT) | `status` (VARCHAR) | ✅ Direct mapping |
| Sync Status | `sync_status` (local_only, pending, synced) | N/A | ❌ Desktop only |
| Version | `version` (INTEGER) | `version` (INTEGER) | ✅ Used for conflict detection |

**Notes:**
- Desktop's `location` field (e.g., "40.7128,-74.0060") is parsed and inserted into the `sample_cores` table on sync
- Desktop's `sync_status` is internal tracking, not synced to cloud

---

## Slides Table

| Concept | Desktop SQLite | Cloud Supabase | Sync Behavior |
|---------|---------------|----------------|---------------|
| Primary Key | `id` (UUID) | `id` (UUID) | ✅ Direct mapping |
| Sample Reference | `sample_id` (UUID FK) | `sample_id` (UUID FK) | ✅ Direct mapping |
| **Slide Title** | **`name`** (TEXT) | **`name`** (TEXT) | ✅ **Direct mapping** |
| **Slide Details** | **`description`** (TEXT) | **`notes`** (TEXT) | ⚠️ **Field renamed: description → notes** |
| Slide Number | `slide_number` (INTEGER) | `slide_number` (INTEGER) | ✅ Direct mapping |
| Status | N/A | `status` (TEXT: draft/complete) | ➕ Cloud adds status |
| Source | N/A | `source` (ENUM: desktop/cloud) | ➕ Cloud tracks origin |
| Version | `version` (INTEGER) | N/A | ➖ Desktop only |

**Critical Notes:**
- ⚠️ **Desktop `description` → Cloud `notes`**: Users' detailed notes are stored in different field names
- ✅ **Desktop `name` → Cloud `name`**: Slide titles now use the same field name (added via migration 20260220000100)
- ❌ **NO metadata duplication**: Fields are stored ONLY in their designated top-level columns, not duplicated in `metadata` JSONB

---

## Frames Table

Desktop uses `frames` table for grid positions on slides. Cloud uses `sample_analysis_frames` table (originally designed for a different workflow).

| Concept | Desktop SQLite | Cloud Supabase | Sync Behavior |
|---------|---------------|----------------|---------------|
| Primary Key | `id` (UUID) | `id` (UUID) | ✅ Direct mapping |
| Slide Reference | `slide_id` (UUID FK) | `slide_id` (UUID FK) | ✅ Direct mapping |
| **Grid Position** | **`gridPosition`** (TEXT: "A1", "B2") | **`frame_coordinate`** (TEXT) | ⚠️ **Field renamed: gridPosition → frame_coordinate** |
| **Z-Axis Depth** | **`depth_level`** (INTEGER) | **`depth_level`** (INTEGER) | ✅ **Top-level column (added in migration)** |
| **Image Sequence** | **`image_number`** (INTEGER) | **`image_number`** (INTEGER) | ✅ **Top-level column (added in migration)** |
| **File Path** | **`file_path`** (TEXT) | **`file_path`** (TEXT) | ✅ **Top-level column (reference only)** |
| **File Type** | **`file_type`** (TEXT: image/video) | **`file_type`** (TEXT) | ✅ **Top-level column (added in migration)** |
| Metadata | `metadata` (TEXT JSON) | `metadata` (JSONB) | ⚠️ Only custom fields, not standard ones |
| Source | N/A | `source` (ENUM: desktop/cloud) | ➕ Cloud tracks origin |

**Critical Notes:**
- ⚠️ **`gridPosition` → `frame_coordinate`**: Same data (alphanumeric grid like "A1", "B2"), different names
- ✅ **Desktop-specific fields now top-level**: `depth_level`, `image_number`, `file_path`, `file_type` are indexed columns for efficient querying
- ❌ **NO metadata duplication**: These fields are stored ONLY as top-level columns, not in `metadata` JSONB
- 📊 **Indexed for performance**: `depth_level` and `image_number` have dedicated indexes for fast queries

**Migration Reference**: See `20260220000200_add_frame_metadata_columns.sql`

---

## Media Tables

Desktop uses `media_files` table. Cloud uses two tables: `media_assets` (file metadata) and `sample_frame_media` (links media to frames).

### Desktop `media_files` Table

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | Primary key |
| `filename` | TEXT | Original filename |
| `filePath` | TEXT | Local filesystem path |
| `fileType` | TEXT | 'image' or 'video' |
| `fileSize` | INTEGER | Bytes |
| `sampleId` | UUID FK | Links to samples |
| `slideId` | UUID FK | Links to slides |
| `gridPosition` | TEXT | Duplicates frame info |
| `depthLevel` | INTEGER | Duplicates frame info |
| `mediaNumber` | INTEGER | Sequence number |
| `organisms` | TEXT JSON | Organism annotations |

### Cloud `media_assets` Table

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | Primary key |
| `entity_type` | TEXT | Polymorphic: 'sample', 'slide', 'frame' |
| `entity_id` | UUID | Foreign key to entity |
| `bucket` | TEXT | Supabase Storage bucket |
| `path` | TEXT | Path in bucket |
| `mime` | TEXT | MIME type |
| `size` | INTEGER | File size in bytes |
| `status` | TEXT | 'pending', 'uploaded', 'linked' |
| `source` | TEXT | 'desktop' or 'cloud' |

### Cloud `sample_frame_media` Table (Bridge)

| Field | Type | Notes |
|-------|------|-------|
| `id` | UUID | Primary key |
| `frame_id` | UUID FK | Links to sample_analysis_frames |
| `media_url` | TEXT | Public URL or path |
| `media_type` | TEXT | 'photo' or 'video' |

**Sync Workflow:**
1. Desktop captures media → saves to local filesystem
2. Desktop uploads file → Supabase Storage (via presigned URL or proxy)
3. Desktop calls POST /media/link → creates `media_assets` record
4. Backend looks up frame by `slide_id` + `frame_coordinate` + `depth_level`
5. Backend creates `sample_frame_media` link if frame found

---

## Field Naming Conventions

### Desktop Conventions (Electron + SQLite)
- **camelCase**: `gridPosition`, `depthLevel`, `imageNumber`
- **Mixed case for FKs**: `sampleId`, `slideId`, `frameId`
- **Text-based JSON**: Metadata stored as TEXT with JSON strings

### Cloud Conventions (Supabase + PostgreSQL)
- **snake_case**: `frame_coordinate`, `depth_level`, `image_number`
- **Consistent FKs**: `sample_id`, `slide_id`, `frame_id`
- **JSONB**: Metadata stored as native JSONB for querying

### Sync Layer Handles Both
The `mapPayloadForType()` function in `deepsoilbackendv4/src/routes/sync.ts` automatically translates:
- `gridPosition` → `frame_coordinate`
- `depthLevel` or `depth_level` → `depth_level`
- `imageNumber` or `image_number` → `image_number`
- Desktop FKs → Cloud FKs (`sampleId` → `sample_id`)

---

## Changes History

### February 2026 (Recent Updates)
- **Migration 20260220000100**: Added `name` column to `slides` table
- **Migration 20260220000200**: Added `depth_level`, `image_number`, `file_path`, `file_type` as top-level columns to `sample_analysis_frames`
- **Sync Cleanup**: Removed metadata duplication (fields no longer stored in both top-level AND metadata JSONB)
- **Media Query Fix**: Updated POST /media/link to query new top-level columns instead of JSONB metadata

### June 2025 (Initial Schema)
- **Migration 20250613182800**: Created `slides` and `frames` tables (originally named differently)
- **Migration 20250613182900**: Added `frame_coordinate` column to support alphanumeric grid positions

---

## Usage Examples

### Querying Frames by Depth Level (Cloud)

**Before (slow, JSONB extraction):**
```sql
SELECT * FROM sample_analysis_frames 
WHERE slide_id = 'uuid-here'
  AND metadata->>'depth_level' = '0';
```

**After (fast, indexed column):**
```sql
SELECT * FROM sample_analysis_frames 
WHERE slide_id = 'uuid-here'
  AND depth_level = 0;
```

### Creating a Slide from Desktop

**Desktop IPC call:**
```typescript
const slide = await window.electronAPI.invoke('database:create-slide', {
  sample_id: 'uuid-here',
  name: 'Slide 1',
  description: 'First microscope slide',
  slide_number: 1
});
```

**Synced to cloud as:**
```json
{
  "sample_id": "uuid-here",
  "name": "Slide 1",
  "notes": "First microscope slide",  // description → notes
  "slide_number": 1,
  "status": "draft",
  "source": "desktop"
}
```

---

## Common Pitfalls & Solutions

### ❌ DO NOT: Store data in both top-level column AND metadata
```typescript
// BAD: Duplication creates inconsistency
{
  name: "Slide 1",
  metadata: { name: "Slide 1" }  // ❌ Duplicate
}
```

### ✅ DO: Store data ONLY in top-level columns
```typescript
// GOOD: Single source of truth
{
  name: "Slide 1",
  metadata: { custom_field: "extra data" }  // ✅ Only custom fields
}
```

### ❌ DO NOT: Query JSONB metadata for standard fields
```typescript
// BAD: Slow and won't use indexes
.eq('metadata->>depth_level', '0')
```

### ✅ DO: Query indexed top-level columns
```typescript
// GOOD: Fast and indexed
.eq('depth_level', 0)
```

---

## Questions or Issues?

If you encounter field mapping issues:
1. Check this document for the correct mapping
2. Review `deepsoilbackendv4/src/routes/sync.ts` (mapPayloadForType function)
3. Check recent migrations in `supabase/migrations/2026*`
4. Verify indexes exist for performance-critical columns

**Last Updated:** February 19, 2026
