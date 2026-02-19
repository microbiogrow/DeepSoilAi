# Image Metadata Services Spec (Desktop)

## Goals
- Capture rich, structured metadata with each media item.
- Support annotations for organisms and microscope settings.
- Maintain provenance and compatibility with DeepSoil.ai.

## Entities
- MediaMetadata (sidecar):
  - mediaId, sampleId, slideId, sessionId
  - gridPosition, depthLevel
  - organisms: [{ taxonId, name, confidence, tags[] }]
  - microscopeSettings: { objective, tubeMag, totalMag, exposureMs, gain, whiteBalance, illumination, notes }
  - captureParams: { width, height, pixelSize?, bitDepth?, sdk }
  - provenance: { deviceId, os, appVersion, schemaVersion, operator, timestamp }

## JSON Example
```json
{
  "mediaId": "uuid-123",
  "sampleId": "sample-abc",
  "slideId": "slide-001",
  "sessionId": "sess-789",
  "gridPosition": "A1",
  "depthLevel": 50,
  "organisms": [
    { "taxonId": "tx-001", "name": "Nematode", "confidence": 0.92, "tags": ["soil"] }
  ],
  "microscopeSettings": {
    "objective": "40x",
    "tubeMag": 1.5,
    "totalMag": 60,
    "exposureMs": 12.5,
    "gain": 1.1,
    "whiteBalance": "auto",
    "illumination": "brightfield",
    "notes": "Centering adjusted"
  },
  "captureParams": {
    "width": 1920,
    "height": 1080,
    "bitDepth": 8,
    "sdk": "toupcam"
  },
  "provenance": {
    "deviceId": "mac-xyz",
    "os": "macOS",
    "appVersion": "1.0.0",
    "schemaVersion": "1.0",
    "operator": "user-123",
    "timestamp": "2026-01-29T12:34:56.000Z"
  }
}
```

## Desktop Integration Points
- On capture (`captureImage`, `captureStillImage`):
  - Build metadata object from UI state (sample/slide, organisms, microscope presets).
  - Save sidecar JSON next to the media file; insert DB records.
- Edit/Annotate UI:
  - Organism panel: add/remove organisms, set confidence, tags.
  - Microscope settings panel: presets (4x/10x/40x), tube magnification, exposure/gain.
- Validation:
  - Professional capture mode requires microscope settings; quick mode allows defaults.

## DB Schema Additions (Local)
- Table `organism_annotations`: id, media_id FK, taxon_id, name, confidence NUMERIC, tags TEXT[]/JSON.
- Table `microscope_settings`: id, media_id FK, objective TEXT, tube_mag REAL, total_mag REAL, exposure_ms REAL, gain REAL, white_balance TEXT, illumination TEXT, notes TEXT.
- Indexes: `media_id` on both tables; composite indexes for common filters.

## Sync Mapping
- POST `/api/media/:id/metadata` accepts the sidecar JSON.
- Partial updates supported (patch organism list, update microscope settings).
- Conflicts handled per alignment plan (timestamps, actor IDs, audit log).
