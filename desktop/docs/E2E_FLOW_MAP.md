# End-to-End Flow Map (Desktop)

## Overview
- Entities: Sample → Slide → CaptureSession → Media → Metadata → Sync.
- Goal: Clear lifecycle from field capture to cloud publication.

## Lifecycle Steps
1. Create/Select Sample
   - name, sample_type, collection_date, location, user_id.
2. Create/Select Slide
   - slide_number, description, linked to sample.
3. Start CaptureSession
   - session id, operator, timestamps; bind sample/slide.
4. Preview & Navigate
   - Start preview, choose grid position (A1..E5), set depth.
5. Capture Media
   - Still or video; generate filename, checksum; store to disk.
6. Record Metadata
   - Sidecar JSON with organisms, microscope settings, capture context, provenance.
7. Review & Annotate
   - UI to confirm captures, edit annotations, add settings.
8. Sync to Cloud
   - Upload file + metadata; handle retries; update statuses.
9. Cloud Processing (optional)
   - AI analysis, validation; return results via webhook or polling.
10. Publish/Share
   - Confirm availability on DeepSoil.ai; link back to desktop record.

## Data Relationships
- Sample 1..N Slides
- Slide 1..N CaptureSessions
- CaptureSession 1..N Media
- Media 1..1 MicroscopeSettings
- Media 0..N OrganismAnnotations

## States & Statuses
- Preview: inactive → active → paused
- Media: captured → annotated → synced → processed → published
- Sync: queued → uploading → verifying → completed → failed (retry)

## Error Handling
- Preview recovery via heartbeat (guarded) and `cameraStreamManager` cleanup.
- Sync retries with exponential backoff; user-visible error messages.
- Conflict resolution per alignment plan.

## Observability
- Logs for capture and sync; progress indicators; local audit trail.

## Future Enhancements
- Batch grid capture and auto-focus; calibration and pixel size estimation.
- Rich taxonomy integrations; ontology mapping.
- End-to-end tests covering capture → metadata → sync.
