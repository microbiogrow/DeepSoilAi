# Questions for Cloud Team - Cloud Sync Integration

**Date:** February 2, 2026  
**Purpose:** Gather requirements for DeepSoilAI Desktop ↔ Cloud synchronization  
**Status:** Awaiting Responses

---

## 🔐 Authentication & Authorization

### OAuth/OIDC Setup
1. **What OAuth provider are you using?**
   - [ ] Auth0
   - [ ] AWS Cognito
   - [ ] Firebase Auth
   - [ ] Custom OAuth server
   - [ ] Other: ___________

2. **What are the OAuth client credentials for the desktop app?**
   - Client ID: ___________
   - Client Secret: ___________ (or is this public client?)
   - Redirect URI format: ___________

3. **What OAuth flow should we use?**
   - [ ] Authorization Code with PKCE (recommended for desktop)
   - [ ] Device Code Flow
   - [ ] Other: ___________

4. **What scopes/permissions should the desktop app request?**
   - Required scopes: ___________
   - Optional scopes: ___________

5. **How do we handle the OAuth redirect in a desktop app?**
   - [ ] Loopback redirect (http://localhost)
   - [ ] Custom URL scheme (deepsoilai://)
   - [ ] Embedded web view
   - [ ] Other: ___________

6. **Token lifetimes:**
   - Access token lifetime: ___________ (minutes/hours)
   - Refresh token lifetime: ___________ (days)
   - Refresh token rotation? [ ] Yes [ ] No

### Authorization & Permissions

7. **How are organizations/teams structured?**
   - Can a user belong to multiple organizations? [ ] Yes [ ] No
   - How does the user select active organization? ___________
   - Are permissions per-organization? [ ] Yes [ ] No

8. **What happens when tokens expire?**
   - Silent refresh? [ ] Yes [ ] No
   - Automatic re-login? [ ] Yes [ ] No
   - Grace period? ___________

9. **Offline authentication:**
   - Can users work offline after initial login? [ ] Yes [ ] No
   - How long can they work offline? ___________

---

## 🌐 API Endpoints

### General API Information

10. **Production API base URL:**
    ```
    https://___________
    ```

11. **Staging/Testing API base URL:**
    ```
    https://___________
    ```

12. **API versioning strategy:**
    - [ ] URL-based (/v1/, /v2/)
    - [ ] Header-based (Accept: application/vnd.api+json; version=1)
    - [ ] No versioning
    - Version to use: ___________

13. **Do you have OpenAPI/Swagger documentation?**
    - [ ] Yes, URL: ___________
    - [ ] No, but we can provide examples
    - [ ] No documentation available

14. **Are there API keys needed in addition to OAuth?**
    - [ ] Yes, API key: ___________
    - [ ] No, OAuth is sufficient

15. **Rate limiting:**
    - Requests per minute: ___________
    - Requests per hour: ___________
    - Rate limit headers returned? [ ] Yes [ ] No
    - Rate limit error code: ___________

### Samples Endpoints

16. **List all samples for a user:**
    ```
    GET ___________
    ```
    - Pagination? [ ] Yes (how?) [ ] No
    - Max results per page: ___________
    - Filter parameters available: ___________

17. **Get single sample:**
    ```
    GET ___________
    ```

18. **Create new sample:**
    ```
    POST ___________
    Content-Type: ___________
    
    Body example:
    {
      
    }
    ```

19. **Update sample:**
    ```
    PATCH/PUT ___________ (which verb?)
    
    Body example:
    {
      
    }
    ```

20. **Delete sample:**
    ```
    DELETE ___________
    ```
    - Hard delete or soft delete? ___________
    - Tombstone support? [ ] Yes [ ] No

### Slides Endpoints

21. **List slides for a sample:**
    ```
    GET ___________
    ```

22. **Create slide:**
    ```
    POST ___________
    
    Body example:
    {
      
    }
    ```

23. **Update slide:**
    ```
    PATCH/PUT ___________
    ```

24. **Delete slide:**
    ```
    DELETE ___________
    ```

### Media Upload Endpoints

25. **Upload media file (image/video):**
    ```
    POST ___________
    Content-Type: multipart/form-data
    
    Form fields:
    - file: ___________
    - metadata: ___________
    - other: ___________
    ```

26. **Alternative upload method (presigned URL):**
    - [ ] We use presigned URLs
    - Get presigned URL: `GET ___________`
    - Upload to presigned URL: `PUT <presigned-url>`

27. **Upload metadata separately:**
    ```
    POST/PATCH ___________
    
    Body example:
    {
      
    }
    ```

28. **Get media file:**
    ```
    GET ___________
    ```
    - Returns URL or file data? ___________

29. **Delete media:**
    ```
    DELETE ___________
    ```

### Sync Endpoints

30. **Delta sync (get changes since timestamp):**
    ```
    GET ___________?since=<timestamp>
    ```
    - Timestamp format: ___________
    - Returns what entities: ___________
    - Includes deletions/tombstones? [ ] Yes [ ] No

31. **Sync health check:**
    ```
    GET ___________
    ```
    - Returns: ___________

32. **Batch operations support:**
    - [ ] Yes, endpoint: ___________
    - [ ] No, use individual requests
    - Max batch size: ___________

### Other Endpoints

33. **User profile:**
    ```
    GET ___________
    ```

34. **Organization/team list:**
    ```
    GET ___________
    ```

---

## 📊 Data Schema

### Sample Entity

35. **Sample fields (please mark required with *):**
    ```json
    {
      "id": "___________",  // Type: ___________, Generated by: ___________
      "name": "___________",  // Type: ___________, Required: [ ] Yes [ ] No
      "type": "___________",  // Type: ___________, Enum values: ___________
      "description": "___________",  // Type: ___________, Max length: ___________
      "collection_date": "___________",  // Type: ___________, Format: ___________
      "gps_coordinates": {
        "latitude": 0.0,  // Type: ___________, Validation: ___________
        "longitude": 0.0  // Type: ___________, Validation: ___________
      },
      "user_id": "___________",  // Type: ___________
      "organization_id": "___________",  // Type: ___________
      "created_at": "___________",  // Type: ___________, Format: ___________
      "updated_at": "___________",  // Type: ___________, Format: ___________
      // Other fields: ___________
    }
    ```

36. **Sample type enum values:**
    - [ ] soil
    - [ ] compost
    - [ ] compost-tea
    - [ ] vermicast
    - [ ] other
    - Other values: ___________

### Slide Entity

37. **Slide fields:**
    ```json
    {
      "id": "___________",
      "sample_id": "___________",
      "slide_number": 0,  // Type: ___________
      "name": "___________",
      "description": "___________",
      "preparation_date": "___________",
      "magnification": 0,  // Enum: ___________ or any integer?
      "material_weight": 0.0,  // Units: ___________
      "dilution_volume": 0.0,  // Units: ___________
      "drop_volume": 0.0,  // Units: ___________
      // Other fields: ___________
    }
    ```

### Frame/Position Entity

38. **Do you have a Frame/Position/Grid concept?**
    - [ ] Yes, schema: ___________
    - [ ] No, we track positions differently: ___________

### Media Entity

39. **Media fields:**
    ```json
    {
      "id": "___________",
      "sample_id": "___________",
      "slide_id": "___________",
      "file_name": "___________",
      "file_path": "___________",  // Full URL or relative path?
      "file_type": "___________",  // Enum: image, video, other?
      "file_size": 0,  // Bytes
      "grid_position": "___________",  // Format: A1, B2, etc.?
      "depth_level": 0,
      "media_number": 0,
      "capture_date": "___________",
      "checksum": "___________",  // Algorithm: SHA-256, MD5, other?
      "metadata": {
        // What goes here? ___________
      },
      // Other fields: ___________
    }
    ```

### GPS/Location Data

40. **GPS coordinate format:**
    - Latitude/Longitude decimal degrees? [ ] Yes [ ] No
    - Precision (decimal places): ___________
    - Altitude included? [ ] Yes [ ] No
    - Accuracy/precision metadata? [ ] Yes [ ] No

### Organism Annotations

41. **Do you have organism annotations?**
    - [ ] Yes, schema: ___________
    - [ ] No, not yet

42. **If yes, annotation fields:**
    ```json
    {
      "id": "___________",
      "media_id": "___________",
      "taxon_id": "___________",
      "name": "___________",
      "confidence": 0.0,  // 0-1 or 0-100?
      "tags": [],
      // Other fields: ___________
    }
    ```

### Microscope Settings

43. **Do you track microscope settings?**
    - [ ] Yes, schema: ___________
    - [ ] No

44. **If yes, settings fields:**
    ```json
    {
      "objective": "___________",
      "tube_magnification": 0,
      "total_magnification": 0,
      "exposure": 0,  // Units: ___________
      "gain": 0.0,
      "white_balance": "___________",
      "illumination": "___________",
      // Other fields: ___________
    }
    ```

### General Schema Questions

45. **How are UUIDs generated?**
    - [ ] Server-side
    - [ ] Client-side
    - [ ] Either (check for collision)
    - UUID version: ___________ (v4, v7, other?)

46. **What happens if client sends existing UUID?**
    - [ ] Error (must be unique)
    - [ ] Treated as update
    - [ ] Other: ___________

47. **Timestamp format:**
    - [ ] ISO 8601 (2026-02-02T10:30:00Z)
    - [ ] Unix timestamp (seconds)
    - [ ] Unix timestamp (milliseconds)
    - [ ] Other: ___________

48. **Required vs optional fields:**
    - Please mark required fields in schemas above with *
    - What happens if required field missing? ___________

49. **Field validation rules:**
    - String max lengths: ___________
    - Number ranges: ___________
    - Regex patterns: ___________
    - Other: ___________

---

## 🔄 Sync Strategy

### Conflict Resolution

50. **What conflict resolution strategy do you prefer?**
    - [ ] Last-write-wins (timestamp-based)
    - [ ] Version-based (increment version number)
    - [ ] User-prompted resolution
    - [ ] Field-specific strategies
    - [ ] Other: ___________

51. **What fields determine "modified"?**
    - [ ] updated_at timestamp
    - [ ] version number
    - [ ] checksum/hash
    - [ ] Other: ___________

52. **How should we handle array fields (like tags)?**
    - [ ] Replace entire array
    - [ ] Merge arrays (union)
    - [ ] User resolution
    - [ ] Other: ___________

### Deletion Handling

53. **How are deletions handled?**
    - [ ] Soft delete (deleted flag)
    - [ ] Hard delete (removed from database)
    - [ ] Tombstone records
    - [ ] Move to archive table
    - [ ] Other: ___________

54. **If soft delete, what fields indicate deletion?**
    - Field name: ___________
    - Field value when deleted: ___________

55. **Are deleted items returned in delta sync?**
    - [ ] Yes, with deleted flag
    - [ ] No, separate endpoint for deletions
    - [ ] No, deletions not tracked

### Sync State Tracking

56. **How should desktop track sync state?**
    - [ ] Timestamp-based (sync items updated_at > last_sync)
    - [ ] Version-based (sync items version > last_version)
    - [ ] Change log table
    - [ ] Other: ___________

57. **What timestamp should we use for delta sync?**
    - [ ] created_at
    - [ ] updated_at
    - [ ] synced_at
    - [ ] Other: ___________

58. **Do you support "sync tokens" for pagination?**
    - [ ] Yes, how do they work? ___________
    - [ ] No, use timestamps

### Duplicate Detection

59. **How should we detect duplicate samples?**
    - [ ] By ID (must be globally unique)
    - [ ] By name + date + user
    - [ ] By checksum
    - [ ] Cloud checks and returns error
    - [ ] Other: ___________

60. **What happens if duplicate detected?**
    - [ ] Error, must resolve
    - [ ] Automatic merge
    - [ ] Create new with different ID
    - [ ] Other: ___________

---

## 💾 Storage & Media

### Storage Infrastructure

61. **Where are media files stored?**
    - [ ] AWS S3
    - [ ] Azure Blob Storage
    - [ ] Google Cloud Storage
    - [ ] On-premises storage
    - [ ] Other: ___________

62. **How do we upload files?**
    - [ ] Direct to API (multipart form)
    - [ ] Presigned URLs
    - [ ] Chunked upload
    - [ ] Other: ___________

### Upload Details

63. **If using presigned URLs:**
    - How to get presigned URL: ___________
    - URL expiration time: ___________
    - Max file size per URL: ___________

64. **If using chunked upload:**
    - Chunk size: ___________
    - How to initiate: ___________
    - How to finalize: ___________
    - Resumable? [ ] Yes [ ] No

65. **File size limits:**
    - Max image size: ___________
    - Max video size: ___________
    - Total storage per user: ___________

### File Verification

66. **What checksum algorithm should we use?**
    - [ ] SHA-256
    - [ ] MD5
    - [ ] SHA-1
    - [ ] None
    - [ ] Other: ___________

67. **Should we send checksum with upload?**
    - [ ] Yes, in metadata
    - [ ] Yes, in header (which header? _________)
    - [ ] No, server calculates

68. **What happens if checksum doesn't match?**
    - [ ] Upload rejected
    - [ ] Warning logged
    - [ ] Ignored
    - [ ] Other: ___________

### CDN & Download

69. **How are media files retrieved?**
    - [ ] Direct download URL
    - [ ] CDN URL
    - [ ] API endpoint (proxied)
    - [ ] Presigned download URL

70. **Are thumbnails/previews available?**
    - [ ] Yes, server-generated
    - [ ] No, client must generate
    - Thumbnail URL format: ___________

### Quotas & Limits

71. **Storage quota per user/organization:**
    - Free tier: ___________
    - Paid tier: ___________
    - How is quota enforced: ___________

72. **What happens when quota exceeded?**
    - [ ] Upload rejected with error
    - [ ] Warning but allowed
    - [ ] Automatic upgrade prompt
    - [ ] Other: ___________

---

## 📱 Workflows

### Field-to-Desktop Scenario

73. **When user creates sample in cloud (e.g., mobile app):**
    - Required fields: ___________
    - GPS auto-populated? [ ] Yes [ ] No
    - Sample ID generated immediately? [ ] Yes [ ] No

74. **When desktop app boots after sample created in cloud:**
    - Should desktop auto-download new samples? [ ] Yes [ ] No
    - Should desktop prompt user? [ ] Yes [ ] No
    - How should desktop identify "new" samples? ___________

75. **When desktop processes a cloud sample:**
    - Should desktop create new slide or append to existing? ___________
    - How to link desktop media to cloud sample? ___________
    - Should GPS from cloud be preserved? [ ] Yes [ ] No [ ] User choice

### Desktop-to-Cloud Scenario

76. **When user creates sample on desktop (offline):**
    - Should desktop generate ID or wait for cloud? ___________
    - What if desktop-generated ID conflicts with cloud? ___________

77. **When desktop syncs to cloud:**
    - All data at once or staged? ___________
    - Metadata before media or together? ___________

### Edge Cases

78. **If sample exists in both cloud and desktop with same ID but different data:**
    - Conflict resolution applies? [ ] Yes [ ] No
    - Merge strategies: ___________

79. **If GPS coordinates differ between cloud and desktop:**
    - [ ] Cloud wins
    - [ ] Desktop wins
    - [ ] Prompt user
    - [ ] Keep both
    - [ ] Other: ___________

80. **If network interruption during upload:**
    - [ ] Automatic retry
    - [ ] Resume from last chunk
    - [ ] Start over
    - [ ] Other: ___________

---

## 🧪 Testing & Sandbox

### Test Environment

81. **Is there a staging/sandbox environment?**
    - [ ] Yes, URL: ___________
    - [ ] No, use production carefully
    - [ ] Coming soon

82. **Can we get test accounts?**
    - [ ] Yes, please create:
      - Username: ___________
      - Password: ___________
    - [ ] No, use personal account

83. **Can we reset test data?**
    - [ ] Yes, how? ___________
    - [ ] No

84. **Are there test fixtures or sample data?**
    - [ ] Yes, available at: ___________
    - [ ] No, we need to create our own

### Testing Support

85. **How can we simulate errors for testing?**
    - Network errors: ___________
    - Rate limiting: ___________
    - Auth failures: ___________
    - Conflicts: ___________

---

## 🚨 Error Handling

### Error Codes

86. **What HTTP status codes are used?**
    - Success: ___________
    - Bad request: ___________
    - Unauthorized: ___________
    - Forbidden: ___________
    - Not found: ___________
    - Conflict: ___________
    - Rate limited: ___________
    - Server error: ___________

87. **Error response format:**
    ```json
    {
      "error": {
        "code": "___________",
        "message": "___________",
        "details": "___________"
      }
    }
    ```

88. **Application-specific error codes:**
    - Duplicate sample: ___________
    - Quota exceeded: ___________
    - Invalid GPS: ___________
    - File too large: ___________
    - Other: ___________

### Retry Guidance

89. **Which errors should we retry?**
    - [ ] 500 Server Error
    - [ ] 502 Bad Gateway
    - [ ] 503 Service Unavailable
    - [ ] 429 Too Many Requests
    - [ ] Network timeouts
    - [ ] Other: ___________

90. **Recommended retry strategy:**
    - [ ] Exponential backoff
    - [ ] Fixed interval
    - [ ] Other: ___________
    - Max retries: ___________
    - Initial delay: ___________

91. **Should we respect Retry-After header?**
    - [ ] Yes
    - [ ] No, it's not provided

---

## 📊 Monitoring & Logging

### Telemetry

92. **Do you want telemetry from desktop app?**
    - [ ] Yes, endpoint: ___________
    - [ ] No

93. **If yes, what should we send?**
    - [ ] Sync events (start, complete, error)
    - [ ] Performance metrics (upload speed, duration)
    - [ ] Error logs
    - [ ] Usage analytics
    - [ ] Other: ___________

### Webhooks

94. **Are there webhooks for long-running operations?**
    - [ ] Yes, for: ___________
    - [ ] No

95. **If yes, webhook registration:**
    - Endpoint: ___________
    - Authentication: ___________

---

## 📝 Additional Information

### Documentation

96. **Where can we find additional documentation?**
    - API docs: ___________
    - Developer portal: ___________
    - Example code: ___________
    - Support: ___________

### Contact

97. **Who should we contact for:**
    - API questions: ___________
    - Auth issues: ___________
    - Data schema: ___________
    - Urgent issues: ___________

### Timeline

98. **When do you expect API to be stable?**
    - [ ] Already stable
    - [ ] Beta (expect changes)
    - [ ] Alpha (major changes possible)
    - Expected stable date: ___________

99. **Are there any planned breaking changes?**
    - [ ] Yes, details: ___________
    - [ ] No

### Other

100. **Anything else we should know?**
     - Best practices: ___________
     - Common pitfalls: ___________
     - Performance tips: ___________
     - Other: ___________

---

## 📋 Next Steps After Receiving Answers

1. **Review responses** with development team
2. **Create** `/docs/CLOUD_SYSTEM_SPECIFICATION.md` with all details
3. **Update** implementation plan based on findings
4. **Identify** any gaps or follow-up questions
5. **Schedule** technical alignment meeting if needed
6. **Get approval** to proceed to Phase 1 implementation

---

**Thank you for your time in answering these questions!**

These details will ensure we build a robust, reliable, and seamless synchronization system between the desktop and cloud platforms.

---

**Completed by:** ___________  
**Date completed:** ___________  
**Reviewed by:** ___________
