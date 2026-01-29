# XYLO Streaming Status (2026-01-29)

## Summary
- Text chat streaming is enabled for Ollama and OpenAI. Anthropic streaming is available behind a feature flag.
- Per-plan max token caps are enforced in both streaming and buffered paths.
- Frontend consumes SSE for incremental token updates; image requests remain buffered.

## Backend
- SSE endpoint: see [deepsoilbackendv4/src/routes/xylo.ts](deepsoilbackendv4/src/routes/xylo.ts).
- LLM streaming dispatcher and providers: see [deepsoilbackendv4/src/services/llmService.ts](deepsoilbackendv4/src/services/llmService.ts).
- Env flags:
  - `XYLO_ENABLE_STREAMING_OPENAI=true` to enable OpenAI streaming.
  - `XYLO_ENABLE_STREAMING_ANTHROPIC=false|true` to control Anthropic streaming.
- Per‑plan caps:
  - `XYLO_CAP_<TIER>_<TEXT|IMAGE>_MAX_TOKENS` (e.g., `XYLO_CAP_FREE_TEXT_MAX_TOKENS`).
- Safety:
  - OpenAI/Anthropic streaming failure paths refund pre‑deducted estimated usage; precise post‑stream reconciliation is planned.

## Frontend
- SSE client: [frontendv4/src/lib/api/xyloApi.ts](frontendv4/src/lib/api/xyloApi.ts).
- Chat UI streaming: [frontendv4/src/components/features/xylo/XyloChatInterface.tsx](frontendv4/src/components/features/xylo/XyloChatInterface.tsx).
- Streaming scope:
  - Text‑only chats stream tokens.
  - Image requests remain buffered.

## Operator Toggles
- Disable external provider streaming:
  - `XYLO_ENABLE_STREAMING_OPENAI=false`
  - `XYLO_ENABLE_STREAMING_ANTHROPIC=false`
- System will fall back to buffered responses automatically.

## Quick Verification
- From the UI, send a text chat and confirm that the assistant bubble updates token‑by‑token.
- Check backend logs to see provider branch selection and streaming start/finish.

## Next Steps
- Implement precise prompt/completion token usage reconciliation post‑stream for OpenAI/Anthropic.
- Optional UX: typing indicator and stream abort/cancel.
