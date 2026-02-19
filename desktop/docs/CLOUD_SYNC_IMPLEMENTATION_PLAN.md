# Cloud Synchronization Implementation Plan
**Created:** February 2, 2026  
**Status:** Planning Phase  
**Goal:** Seamless automatic cloud synchronization between DeepSoilAI Desktop and Cloud System

---

## Executive Summary

This plan outlines the implementation of automatic, intelligent cloud synchronization between the DeepSoilAI Desktop application and the cloud platform. The system will support bidirectional workflows where samples can be created in either the cloud or desktop application, then seamlessly synchronized with minimal user intervention.

---

## Cloud System Inputs (2026-02-02)

- Auth: Supabase Auth (GoTrue); PKCE; public client; deepsoilai://auth-callback (loopback fallback)
- Scopes: openid, email, profile; silent refresh with refresh rotation
- API: dev at http://localhost:8000/api; no versioning yet; plan to move to /v1
- Storage: Supabase Storage; direct multipart uploads; 10MB per-file cap; CDN URLs; no presigned/chunked yet
- Sync: Timestamp-based delta (`updated_at > last_sync`); last-write-wins initially; arrays replace; soft delete+tombstones recommended
- Data: UUID v4 server-side; desktop can generate UUID v4 offline; sample types: soil, compost, vermicast, compost_tea_brew, compost_extract
- Frames: `sample_analysis_frames` with `frame_coordinate` (e.g., A1), `frame_number` (global per sample)

Implications for implementation:
- Implement PKCE flow with deep link and loopback fallback; store refresh securely; auto silent refresh when <5 minutes to expiry
- Enforce staged sync: metadata first, then media; compress images client-side; defer large video chunking until API supports it
- Use CDN URLs for retrieval; generate thumbnails client-side for now
- Implement delta sync via `updated_at`; add soft-delete handling (is_deleted, tombstones) when cloud exposes endpoints
- Prompt user on GPS conflicts; preserve cloud GPS by default

## Phase 0: Information Gathering & Requirements (CRITICAL - NO BUILDING)

### Objective
Gather ALL necessary information about the cloud system before any implementation begins.

### 0.1 Cloud System API Documentation
**Questions to Answer:**
- [ ] What is the base URL for the cloud API endpoints?
- [ ] What authentication method is used? (OAuth 2.0, JWT, API Keys, etc.)
- [ ] What are the exact API endpoints for:
  - User authentication
  - Sample CRUD operations
  - Slide/Frame CRUD operations
  - Media upload (images/videos)
  - Metadata synchronization
  - GPS/location data management
  - Organism annotations
  - Sync status/health checks
- [ ] What are the rate limits for API calls?
- [ ] What are the file size limits for uploads?
- [ ] What file formats are supported for media?
- [ ] What is the pagination strategy for large datasets?

### 0.2 Cloud Data Schema
**Questions to Answer:**
- [ ] What are the exact field names and types for:
  - Sample entity
  - Slide entity
  - Frame/Position entity
  - Media entity (images/videos)
  - GPS location data
  - User/Account data
  - Organism annotations
  - Microscope settings
- [ ] What are the required vs. optional fields?
- [ ] What are the validation rules for each field?
- [ ] How are relationships between entities represented?
- [ ] What are the unique identifiers (UUIDs, auto-increment IDs, etc.)?
- [ ] How is versioning/history tracked?
- [ ] What timestamps are tracked (created_at, updated_at, synced_at, etc.)?

### 0.3 Authentication & Authorization
**Questions to Answer:**
- [x] How do users authenticate from the desktop app? Supabase Auth (GoTrue) via PKCE
- [x] Where are credentials stored securely? macOS Keychain (desktop), refresh token rotation supported
- [x] How is the token refresh mechanism implemented? Silent refresh when <5 min to expiry
- [x] What scopes/permissions are needed? openid, email, profile
- [x] How are organizations/teams managed? Single-user scope (orgs planned)
- [x] Can a user belong to multiple organizations? Not currently
- [x] How is offline authentication handled? Allowed; restore using stored refresh token
- [x] What happens when tokens expire during sync? Attempt silent refresh; re-login if refresh fails

### 0.4 Sync Workflows & Conflict Resolution
**Questions to Answer:**
- [x] Conflict resolution: Last-write-wins (timestamp) initially; field-specific later
- [x] Deletions: Soft delete recommended (is_deleted + tombstones); endpoints pending
- [x] Sync state: Timestamp-based delta via `updated_at > last_sync`
- [x] Duplicate IDs: Cloud rejects duplicates; client should re-generate UUID
- [x] Partial uploads: Retry; resumable not yet supported (recommend future)
- [x] Duplicates: Enforced by constraints; return 409 conflict

### 0.5 Cloud Storage & Media Management
**Questions to Answer:**
- [x] Storage: Supabase Storage (CDN-backed)
- [x] Upload mechanism: Direct API multipart; no presigned/chunked yet; 10MB per-file cap
- [x] Checksums: SHA-256 recommended; reject mismatch
- [x] CDN: Public Supabase URLs
- [x] Thumbnails: Client-generated (server-side recommended later)
- [x] Metadata: Provenance, microscope settings, annotations (sidecar)
- [x] Quotas: Plan-based; enforce via 403 LIMIT_REACHED (TBD specifics)

### 0.6 Sync Triggers & Scheduling
**Questions to Answer:**
- [ ] When should sync occur?
  - On app startup?
  - On network connection?
  - On schedule (every X minutes)?
  - On user action (capture, save, etc.)?
  - Manual trigger only?
- [ ] What is the sync priority?
  - Metadata before media?
  - Recent items first?
  - By sample/slide hierarchy?
- [ ] How is bandwidth managed?
- [ ] Can users pause/resume sync?
- [ ] How are background syncs handled when app is closed?

### 0.7 Error Handling & Monitoring
**Questions to Answer:**
- [ ] What error codes are returned by the API?
- [ ] How should each error type be handled?
- [ ] What retry strategies are recommended?
- [ ] How are transient vs. permanent errors distinguished?
- [ ] What telemetry/logging is expected?
- [ ] Are there webhooks for sync status updates?
- [ ] How are sync failures surfaced to users?

### 0.8 Field-to-Desktop Workflow
**Specific Scenario Analysis:**
- [ ] How does a user create a sample in the cloud with GPS data?
- [ ] What fields are required vs. pre-filled?
- [ ] How is the sample ID generated in the cloud?
- [ ] When the desktop app boots, how does it discover new cloud samples?
- [ ] How does the desktop app match a processing session to an existing cloud sample?
- [ ] What happens if GPS data differs between cloud and desktop?
- [ ] How are slide numbers/names coordinated?
- [ ] How are grid positions synchronized?

---

## Phase 1: Desktop Data Model Alignment

### Objective
Ensure the desktop database schema aligns perfectly with the cloud system's data model.

### 1.1 Schema Audit & Gap Analysis
- [ ] Compare existing SQLite schema with cloud schema
- [ ] Identify missing fields in desktop schema
- [ ] Identify deprecated/unnecessary fields
- [ ] Document field mapping (desktop → cloud)
- [ ] Identify data type mismatches

### 1.2 Database Migration Planning
- [ ] Design migration scripts for schema updates
- [ ] Plan for backward compatibility
- [ ] Define data transformation rules
- [ ] Create backup/rollback strategy
- [ ] Test migrations on sample data

### 1.3 UUID & ID Strategy
- [ ] Implement UUIDv4 generation for all entities
- [ ] Ensure IDs are unique across desktop and cloud
- [ ] Add ID validation and collision detection
- [ ] Update database models with cloud-compatible IDs
- [ ] Migrate existing records to new ID format

### 1.4 Metadata & Provenance Fields
- [ ] Add `schema_version` field to all entities
- [ ] Add `app_version` field for tracking
- [ ] Add `device_id` field for provenance
- [ ] Add `user_id` field for account linking
- [ ] Add `sync_status` field (unsynced, syncing, synced, error)
- [ ] Add `last_synced_at` timestamp
- [ ] Add `cloud_id` field for cloud reference
- [ ] Add `checksum_sha256` for media files

### 1.5 Sync State Management Tables
- [ ] Create `sync_queue` table for pending operations
- [ ] Create `sync_log` table for audit trail
- [ ] Create `sync_conflicts` table for conflict resolution
- [ ] Create `cloud_credentials` table (encrypted)
- [ ] Add indexes for efficient sync queries

---

## Phase 2: Authentication & Account Integration

### Objective
Implement secure authentication and account linking between desktop and cloud.

### 2.1 Authentication Service Implementation
- [ ] Implement OAuth 2.0/OIDC client
- [ ] Create login UI flow
- [ ] Implement token storage (macOS Keychain)
- [ ] Implement token refresh mechanism
- [ ] Add automatic token expiration handling
- [ ] Implement logout functionality

### 2.2 User Profile Management
- [ ] Fetch user profile from cloud on login
- [ ] Store user data locally
- [ ] Sync user preferences
- [ ] Handle multi-organization scenarios
- [ ] Implement organization/team selection UI

### 2.3 Offline Mode Support
- [ ] Design offline authentication strategy
- [ ] Cache user credentials securely
- [ ] Implement "work offline" mode toggle
- [ ] Queue operations for later sync
- [ ] Show sync status in UI

### 2.4 Account Linking & Migration
- [ ] Link local samples to cloud user account
- [ ] Migrate anonymous samples to authenticated user
- [ ] Handle account switching
- [ ] Implement data export/import for account transfer

---

## Phase 3: Cloud API Client Implementation

### Objective
Build a robust, reliable API client for all cloud operations.

### 3.1 HTTP Client Setup
- [ ] Choose HTTP library (axios, fetch, etc.)
- [ ] Implement request/response interceptors
- [ ] Add authentication header injection
- [ ] Implement request retry logic with exponential backoff
- [ ] Add request timeout handling
- [ ] Implement circuit breaker for failing endpoints

### 3.2 API Endpoint Implementations
**Samples:**
- [ ] GET /api/samples (list with pagination)
- [ ] GET /api/samples/:id (get single)
- [ ] POST /api/samples (create)
- [ ] PATCH /api/samples/:id (update)
- [ ] DELETE /api/samples/:id (delete/tombstone)

**Slides:**
- [ ] GET /api/samples/:sampleId/slides
- [ ] POST /api/samples/:sampleId/slides
- [ ] PATCH /api/slides/:id
- [ ] DELETE /api/slides/:id

**Media:**
- [ ] POST /api/media (upload with multipart form)
- [ ] POST /api/media/:id/metadata (metadata upsert)
- [ ] GET /api/media/:id
- [ ] DELETE /api/media/:id

**Sync:**
- [ ] GET /api/sync/delta?since=timestamp
- [ ] GET /api/sync/status
- [ ] POST /api/sync/health

### 3.3 Error Handling & Resilience
- [ ] Define error types (network, auth, validation, server, etc.)
- [ ] Implement error-specific handling logic
- [ ] Add user-friendly error messages
- [ ] Implement request queue for failed operations
- [ ] Add telemetry for API errors

### 3.4 Request Batching & Optimization
- [ ] Implement batch metadata upsert (50-200 items)
- [ ] Add request deduplication
- [ ] Implement request prioritization
- [ ] Add bandwidth throttling
- [ ] Cache frequently accessed data

---

## Phase 4: Sync Engine Implementation

### Objective
Build the core synchronization engine with intelligent conflict resolution.

### 4.1 Sync Queue Service
- [ ] Implement priority queue for sync operations
- [ ] Add operation types (create, update, delete, upload)
- [ ] Implement queue persistence (survive app restart)
- [ ] Add queue inspection/debugging tools
- [ ] Implement queue clearing/reset

### 4.2 Upload Manager
**Media Upload:**
- [ ] Implement chunked file upload (5-20MB chunks)
- [ ] Add resumable upload support
- [ ] Implement SHA-256 checksum generation
- [ ] Add checksum verification
- [ ] Implement upload progress tracking
- [ ] Add parallel upload support (configurable)
- [ ] Implement upload cancellation

**Metadata Upload:**
- [ ] Generate metadata sidecar JSON
- [ ] Include provenance data (device, app version, timestamps)
- [ ] Include microscope settings
- [ ] Include organism annotations
- [ ] Batch metadata upserts

### 4.3 Download Manager
- [ ] Implement delta sync (only changed items)
- [ ] Download new cloud samples
- [ ] Download sample updates
- [ ] Download media metadata
- [ ] Implement download prioritization
- [ ] Add download progress tracking

### 4.4 Conflict Resolution
**Strategies:**
- [ ] Timestamp-based (cloud wins by default)
- [ ] Field-level merging for arrays (tags, organisms)
- [ ] User-prompted resolution for critical conflicts
- [ ] Conflict logging and audit trail
- [ ] Conflict resolution UI

**Detection:**
- [ ] Compare `updated_at` timestamps
- [ ] Detect simultaneous edits
- [ ] Detect deleted items on one side
- [ ] Detect ID collisions

### 4.5 Sync State Management
- [ ] Track sync status per entity
- [ ] Implement sync progress tracking
- [ ] Add sync statistics (items pending, errors, etc.)
- [ ] Implement sync history
- [ ] Add sync reset/re-sync functionality

---

## Phase 5: Field-to-Desktop Workflow Implementation

### Objective
Implement the specific workflow where samples are created in cloud with GPS, then processed on desktop.

### 5.1 Cloud Sample Discovery
- [ ] On app startup, fetch cloud samples
- [ ] Show cloud samples in desktop UI
- [ ] Mark cloud-only samples distinctly
- [ ] Allow filtering by sync status
- [ ] Implement search across local and cloud samples

### 5.2 Sample Matching & Linking
**Scenario: User creates sample in cloud, processes on desktop**
- [ ] Detect when desktop processes a sample with matching name/date
- [ ] Prompt user to link to existing cloud sample
- [ ] Auto-link if GPS coordinates match
- [ ] Merge GPS data from cloud into desktop record
- [ ] Mark sample as linked in both systems

**Scenario: User creates sample on desktop, cloud sample exists**
- [ ] Check cloud for duplicate samples before creating
- [ ] Prompt user if potential duplicate found
- [ ] Allow manual linking
- [ ] Prevent accidental duplicates

### 5.3 GPS Data Synchronization
- [ ] Preserve GPS data from cloud
- [ ] Allow desktop to override if user confirms
- [ ] Show GPS source (cloud vs. desktop)
- [ ] Validate GPS coordinate formats
- [ ] Handle missing GPS data gracefully

### 5.4 Slide & Grid Coordination
- [ ] Sync slide numbers between cloud and desktop
- [ ] Ensure grid position consistency
- [ ] Handle cloud-initiated slides
- [ ] Handle desktop-initiated slides
- [ ] Merge slide metadata

### 5.5 Workflow UI Updates
- [ ] Show cloud sync status on dashboard
- [ ] Add "Process Cloud Sample" action
- [ ] Show GPS data in sample details
- [ ] Add link/unlink sample UI
- [ ] Add sync status indicators throughout app

---

## Phase 6: UI/UX for Sync

### Objective
Provide clear, informative UI for sync operations with minimal user friction.

### 6.1 Sync Status Indicators
- [ ] Global sync status in header/sidebar
- [ ] Per-sample sync status badges
- [ ] Per-media sync status icons
- [ ] Sync progress bars for uploads
- [ ] Network connectivity indicator

### 6.2 Sync Settings & Controls
- [ ] Settings page for sync configuration
- [ ] Auto-sync toggle
- [ ] Sync frequency selector
- [ ] WiFi-only mode
- [ ] Background sync settings
- [ ] Manual sync trigger button

### 6.3 Sync Activity Feed
- [ ] Show recent sync operations
- [ ] Show sync errors with actions
- [ ] Show conflict resolution needed
- [ ] Show upload/download progress
- [ ] Filter by sync status

### 6.4 Error & Conflict UI
- [ ] Show sync errors prominently
- [ ] Provide retry actions
- [ ] Show conflict resolution dialog
- [ ] Provide clear error messages
- [ ] Allow ignoring non-critical errors

### 6.5 Offline Mode UI
- [ ] Show "working offline" indicator
- [ ] Queue operations with count
- [ ] Show "will sync when online"
- [ ] Allow viewing queued operations
- [ ] Allow manual retry when online

---

## Phase 7: Testing & Validation

### Objective
Thoroughly test all sync scenarios to ensure reliability and data integrity.

### 7.1 Unit Tests
- [ ] Test sync queue operations
- [ ] Test conflict resolution logic
- [ ] Test file upload/download
- [ ] Test authentication flows
- [ ] Test API client error handling

### 7.2 Integration Tests
- [ ] Test end-to-end sample creation → sync → cloud
- [ ] Test cloud sample → desktop download → processing
- [ ] Test media upload → verification
- [ ] Test conflict detection and resolution
- [ ] Test offline → online sync

### 7.3 Scenario Testing
**Field-to-Desktop Flow:**
- [ ] Create sample in cloud with GPS
- [ ] Boot desktop app
- [ ] Discover cloud sample
- [ ] Process sample on desktop
- [ ] Verify data merging
- [ ] Verify sync back to cloud

**Desktop-to-Cloud Flow:**
- [ ] Create sample on desktop
- [ ] Capture media
- [ ] Sync to cloud
- [ ] Verify all data in cloud
- [ ] Modify on cloud
- [ ] Sync changes back to desktop

**Conflict Scenarios:**
- [ ] Edit same sample on both sides
- [ ] Delete on one side, edit on other
- [ ] Network interruption during upload
- [ ] Token expiration during sync
- [ ] Rate limiting

### 7.4 Performance Testing
- [ ] Test with large samples (100+ images)
- [ ] Test with poor network conditions
- [ ] Test with multiple simultaneous operations
- [ ] Test app startup with large sync queue
- [ ] Test memory usage during large uploads

### 7.5 Security Testing
- [ ] Verify token storage security
- [ ] Test authentication edge cases
- [ ] Verify no sensitive data in logs
- [ ] Test authorization boundaries
- [ ] Verify data encryption in transit

---

## Phase 8: Monitoring & Observability

### Objective
Provide visibility into sync health and performance.

### 8.1 Logging
- [ ] Log sync start/complete events
- [ ] Log errors with context
- [ ] Log API request/response (debug mode)
- [ ] Implement log levels (debug, info, warn, error)
- [ ] Add log rotation
- [ ] Sanitize sensitive data from logs

### 8.2 Metrics & Analytics
- [ ] Track sync success/failure rates
- [ ] Track sync duration
- [ ] Track upload/download speeds
- [ ] Track conflict frequency
- [ ] Track API error types
- [ ] Send anonymized telemetry (opt-in)

### 8.3 Health Checks
- [ ] Periodic API health check
- [ ] Network connectivity monitoring
- [ ] Storage quota monitoring
- [ ] Queue size monitoring
- [ ] Auto-recovery from common failures

### 8.4 User Notifications
- [ ] Notify on sync completion
- [ ] Notify on sync errors requiring action
- [ ] Notify on conflicts requiring resolution
- [ ] Notify on quota limits
- [ ] Allow notification preferences

---

## Phase 9: Documentation & Handoff

### Objective
Document the sync system for developers and users.

### 9.1 Developer Documentation
- [ ] API client usage guide
- [ ] Sync engine architecture
- [ ] Adding new syncable entities
- [ ] Conflict resolution guide
- [ ] Troubleshooting guide
- [ ] Testing guide

### 9.2 User Documentation
- [ ] Sync feature overview
- [ ] Offline mode guide
- [ ] Conflict resolution for users
- [ ] Troubleshooting common issues
- [ ] FAQ

### 9.3 Runbook
- [ ] Common sync issues and solutions
- [ ] Manual sync trigger procedures
- [ ] Sync reset procedures
- [ ] Data recovery procedures
- [ ] Log collection for support

---

## Data Flow Diagrams

### Flow 1: Field-to-Desktop Sample Processing

```
CLOUD (Field)                          DESKTOP (Lab)
─────────────                          ─────────────

1. User creates sample                 
   - Name: "Field Sample A"
   - GPS: 40.7128, -74.0060
   - Type: Soil
   - Cloud ID: uuid-1
   
2. Sample saved to cloud
   ↓
   [Cloud Database]
                                       3. User boots desktop app
                                          ↓
                                       4. Desktop authenticates
                                          ↓
                                       5. Desktop fetches cloud samples
                                          ← GET /api/samples
                                          
                                       6. Desktop shows cloud samples
                                          - "Field Sample A" (cloud)
                                          
                                       7. User selects "Field Sample A"
                                          ↓
                                       8. Desktop downloads sample metadata
                                          ← GET /api/samples/uuid-1
                                          
                                       9. Desktop creates local copy
                                          - Local ID: uuid-1 (same)
                                          - Cloud ID: uuid-1
                                          - Sync status: synced
                                          - GPS: 40.7128, -74.0060 (from cloud)
                                          
                                       10. User processes sample
                                           - Creates slide
                                           - Captures images at grid positions
                                           - Adds annotations
                                           
                                       11. Desktop marks media as unsynced
                                           ↓
                                       12. Desktop syncs media to cloud
                                           → POST /api/media (upload image)
                                           → POST /api/media/:id/metadata
                                           
13. Cloud receives media              
    - Associates with sample uuid-1
    - Preserves GPS data
    - Adds desktop-generated metadata
    ↓
14. Cloud confirms upload
    ← 200 OK { mediaId: uuid-2 }
                                       15. Desktop marks media as synced
                                           - Updates local record
                                           - Stores cloud media ID
```

### Flow 2: Desktop-to-Cloud Sample Creation

```
DESKTOP                                CLOUD
───────                                ─────

1. User creates sample (offline)
   - Name: "Lab Sample B"
   - Type: Compost
   - Local ID: uuid-3
   - Sync status: unsynced
   
2. User captures media
   - Images, videos
   - Sync status: unsynced
   
3. App detects network connection
   ↓
4. Sync engine starts
   ↓
5. Create sample on cloud
   → POST /api/samples
     { name: "Lab Sample B", ... }
                                       6. Cloud creates sample
                                          - Cloud ID: uuid-3 (from desktop)
                                          ↓
                                       7. Cloud returns success
                                          ← 201 Created { id: uuid-3 }
                                          
8. Desktop updates local record
   - Sync status: synced
   - Cloud ID: uuid-3
   ↓
9. Upload media files
   → POST /api/media (file + metadata)
                                       10. Cloud stores media
                                           - Associates with sample uuid-3
                                           ↓
                                       11. Cloud returns success
                                           ← 200 OK { mediaId: uuid-4 }
                                           
12. Desktop marks media as synced
```

### Flow 3: Conflict Resolution

```
DESKTOP                                CLOUD
───────                                ─────

1. User edits sample (offline)
   - Sample ID: uuid-1
   - Description: "Updated desc"
   - Updated at: 2026-02-02 10:00:00
   
2. Sample marked as unsynced
                                       Meanwhile...
                                       
                                       3. User edits same sample on web
                                          - Sample ID: uuid-1
                                          - Description: "Different update"
                                          - Updated at: 2026-02-02 10:05:00
                                          
4. Desktop comes online
   ↓
5. Desktop attempts sync
   → PATCH /api/samples/uuid-1
     { description: "Updated desc",
       updated_at: "2026-02-02T10:00:00Z" }
       
                                       6. Cloud detects conflict
                                          - Local updated_at < Cloud updated_at
                                          ↓
                                       7. Cloud returns conflict
                                          ← 409 Conflict
                                          { cloud_version: {...},
                                            desktop_version: {...} }
                                            
8. Desktop detects conflict
   ↓
9. Desktop shows conflict UI
   - Show both versions
   - Prompt user to choose:
     • Keep cloud version
     • Keep desktop version
     • Merge manually
     
10. User selects resolution
    ↓
11. Desktop applies resolution
    ↓
12. Desktop syncs resolved version
    → PATCH /api/samples/uuid-1
      { description: "Merged desc",
        updated_at: "2026-02-02T10:10:00Z" }
        
                                       13. Cloud accepts update
                                           ← 200 OK
```

---

## Success Criteria

### Phase 0 (Information Gathering)
✅ All questions answered with documented responses  
✅ Cloud API documentation obtained or created  
✅ Data schema mapping completed  
✅ Authentication flow documented  
✅ Sync workflows agreed upon with cloud team  

### Phase 1 (Data Model)
✅ Desktop schema matches cloud schema  
✅ All entities have UUIDs  
✅ Sync metadata fields added  
✅ Database migrations tested  

### Phase 2 (Authentication)
✅ Users can log in from desktop  
✅ Tokens stored securely  
✅ Token refresh works automatically  
✅ Offline mode functional  

### Phase 3 (API Client)
✅ All CRUD operations implemented  
✅ Error handling robust  
✅ Retry logic working  
✅ API calls succeed in testing  

### Phase 4 (Sync Engine)
✅ Media uploads successfully  
✅ Metadata syncs correctly  
✅ Conflicts detected and resolved  
✅ Queue persists across app restarts  

### Phase 5 (Field Workflow)
✅ Cloud samples discovered on desktop  
✅ Desktop can process cloud samples  
✅ GPS data preserved  
✅ Samples link correctly  

### Phase 6 (UI/UX)
✅ Sync status visible throughout app  
✅ Errors surfaced to users  
✅ Manual sync works  
✅ Settings configurable  

### Phase 7 (Testing)
✅ All unit tests pass  
✅ Integration tests pass  
✅ Scenario tests pass  
✅ Performance acceptable  

### Phase 8 (Monitoring)
✅ Logs provide useful debugging info  
✅ Metrics tracked  
✅ Health checks functional  

### Phase 9 (Documentation)
✅ Developer docs complete  
✅ User docs complete  
✅ Runbook created  

---

## Risk Mitigation

### Risk: Cloud API changes without notice
**Mitigation:** Version API endpoints, implement API compatibility layer, monitor for breaking changes

### Risk: Network failures during large uploads
**Mitigation:** Chunked uploads, resumable uploads, checksums, retry logic

### Risk: Conflicts damage user data
**Mitigation:** Never auto-delete, always preserve both versions, user-prompted resolution for critical data

### Risk: Token theft or security breach
**Mitigation:** Use OS keychain, encrypt at rest, short-lived tokens, audit logs

### Risk: Sync queue grows unbounded
**Mitigation:** Queue size limits, old item expiration, manual queue clearing

### Risk: Poor performance with large datasets
**Mitigation:** Pagination, incremental sync, background processing, user controls

---

## Next Steps

1. **STOP ALL DEVELOPMENT** until Phase 0 is complete
2. Schedule meeting with cloud team to answer Phase 0 questions
3. Obtain cloud API documentation
4. Review and approve this plan
5. Begin implementation only after all information is gathered

---

## Questions for Cloud Team

### Authentication
1. What OAuth provider are you using? (Auth0, Cognito, custom?)
2. What are the OAuth client credentials for desktop app?
3. What scopes/permissions should desktop request?
4. How should we handle the OAuth redirect for a desktop app?
5. Do you support PKCE flow for native apps?

### API Endpoints
1. Can you provide OpenAPI/Swagger documentation?
2. What is the production API base URL?
3. What is the staging/testing API base URL?
4. Are there API keys needed in addition to OAuth?
5. What versioning strategy for the API? (/v1/, /v2/, header-based?)

### Data Model
1. Can you share the database schema or TypeScript types?
2. How are UUIDs generated? (client-side or server-side?)
3. What happens if we send a UUID that already exists?
4. What are the exact validation rules for each field?

### Sync Strategy
1. Do you prefer push-based or pull-based sync?
2. Is there a webhook system for real-time updates?
3. How should we handle very large media files (>100MB)?
4. Do you support resumable uploads?
5. What checksum algorithm should we use?

### Conflict Resolution
1. What is your preferred conflict resolution strategy?
2. Do you track version numbers or just timestamps?
3. How are deletions handled? (soft delete, tombstones, hard delete?)

### Storage
1. Where should we upload media? (direct to S3, through your API, presigned URLs?)
2. What is the max file size?
3. What is the quota per user/organization?
4. How are storage costs allocated?

### Testing
1. Do you have a sandbox/testing environment?
2. Can we get test accounts?
3. Is there a way to reset test data?
4. Are there test fixtures or sample data available?

---

## Appendices

### Appendix A: Current Desktop Schema
See: `/src/main/services/database.ts`

### Appendix B: Existing Sync Queue Implementation
See: `/src/main/services/sync-queue.ts`

### Appendix C: DEEPSOILAI Alignment Plan
See: `/docs/DEEPSOILAI_ALIGNMENT_PLAN.md`

### Appendix D: E2E Flow Map
See: `/docs/E2E_FLOW_MAP.md`

---

**Document Version:** 1.0  
**Last Updated:** February 2, 2026  
**Owner:** Development Team  
**Reviewers:** Cloud Team, Product Team, QA Team
