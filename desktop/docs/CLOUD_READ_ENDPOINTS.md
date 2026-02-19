# Cloud Read Endpoints (GET)

Grouped by router base with auth notes and aliases. Use JWT for endpoints requiring authentication or scope beyond sync-only API keys.

## Health
- /health: service health probe
- /api/health: API health
- /api/v1/health: v1 health

## LLM
- /api/llm/providers: list available LLM providers (auth)

## XYLO
- /api/xylo/evolution-catalog: full evolution stage catalog
- /api/xylo/evolution-state: current user evolution (auth)
- /api/xylo/evolution/state: alias for evolution-state (auth)
- /api/xylo/sessions: list user chat sessions (auth)
- /api/xylo/history: chat history; optional session_id filter (auth)
- /api/xylo/health/llm: Ollama health (returns disabled when demo mode)

## XYLO Reports
- /api/xylo/reports/: list user reports (auth)
- /api/xylo/reports/:reportId: get single report (auth)
- Aliases: /api/xylo-reports/ and /api/xylo-reports/:reportId (auth)

## Tokens (dual-mount)
- /api/tokens/balance and /api/user/tokens/balance: token balance (auth)
- /api/tokens/credits and /api/user/tokens/credits: token credits (auth)
- /api/tokens/history and /api/user/tokens/history: transaction history (auth)

## Bundles
- /api/bundles/available: list bundle packages
- /api/bundles/:bundleId: bundle details

## Soil Compaction Readings
- /api/soil-compaction-readings/: list readings with filters/pagination (auth)
- /api/soil-compaction-readings/:readingId: single reading (auth)

## Soil Samples
- /api/soil-samples/health: samples service health
- /api/soil-samples/: list samples (auth, paid plan)
- /api/soil-samples/:sampleId: single sample (auth, paid plan)
- Dual-mount aliases: /api/samples/ and /api/samples/:sampleId

## Slides
- /api/slides/:slideId: get slide (auth)

## Spaces
- /api/spaces/: list spaces (auth)
- /api/spaces/:id: space by id (auth)

## Temperature
- /api/temperature/: get temperature readings (auth)

## Web Search
- /api/web-search/history: user search history (auth)
- /api/web-search/status: search status (auth)

## User
- /api/users/me: authenticated user profile (auth)

## User Activities & Events
- /api/user/activities/: list activities (auth)
- /api/user/events/: list events (auth)

## Calendar
- /api/calendar/events: events (auth)
- /api/calendar/user-activities: user activities (auth)

## RAG
- /api/rag/documents: list documents (auth)

## Monitor (v1)
- /api/v1/monitor/events: recent monitor events

## System
- /api/system/health and /api/systems/health: system health
- Additional GET endpoints under /api/system and /api/systems (status/config) (auth)

## Govee (IoT)
- /api/govee/devices: list devices (auth)
- /api/govee/data: device data (auth)

Notes:
- Authentication: Many endpoints require JWT; sync-only API keys may be insufficient for storage/monitor and user-scoped reads. Prefer JWT where noted.
- Aliases: Where dual-mount or alias paths exist, either path is supported. The desktop app caches the first successful path per category.
