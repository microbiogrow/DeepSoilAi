# Ollama Setup and Apache-2.0 Model Selection

This document covers deploying Ollama via Docker, preloading Apache-2.0 licensed models, and wiring them to the XYLO feature.

## Deployment

- Service: `ollama` is added to `docker-compose.yml` (port 11434, persistent `ollama_data` volume, healthcheck).
- Init: `ollama-init` preloads models once and exits.
- Backend: `backend-dev` is configured with `OLLAMA_HOST=http://ollama:11434`.

### Start services

```bash
# From repo root
docker compose pull
docker compose up -d ollama ollama-init backend-dev frontend-dev
# Check Ollama is healthy
curl -s http://localhost:11434/api/tags | jq
```

## Apache-2.0 Models (Recommended)

The following models are widely used, commercially permissible (Apache-2.0), and available via Ollama:

- Mixtral 8x7B Instruct (`mixtral`): Strong general reasoning and summarization; good for XYLO compost trend synthesis and comparisons.
- Mistral 7B Instruct (`mistral`): Lightweight and fast; good for quick chat and on-CPU development.
- Qwen2.5 14B Instruct (`qwen2.5:14b-instruct`): Balanced general chat; strong multilingual abilities and numbers; useful for reporting.
- Qwen2.5 Coder 7B (`qwen2.5-coder:7b-instruct`): Code-oriented responses for developer utilities if needed.
- Nomic Embed Text (`nomic-embed-text`): Embedding model for retrieval tasks (RAG); Apache-2.0.

> Note: Meta Llama models are NOT Apache-2.0 (Meta license). The above models are selected to meet Apache-2.0 requirements.

## XYLO Integration

XYLO routes accept a `llm_provider` string and will dispatch to Ollama when prefixed `ollama_`.

### Example request

```json
{
  "message": "Summarize compost pile trends by week and note anomalies.",
  "llm_provider": "ollama_mixtral",
  "session_id": "<uuid>"
}
```

Supported provider IDs include:
- `ollama_mixtral`
- `ollama_mistral`
- `ollama_qwen2.5:14b-instruct`
- `ollama_qwen2.5-coder:7b-instruct`

The backend maps these to Ollama models and calls `OLLAMA_HOST/api/chat`.

## Use-Case Mapping

- Compost Trends & Summaries: `mixtral` → better aggregation, comparisons; `qwen2.5:14b-instruct` → strong on numeric and multilingual context.
- Fast Interaction / CPU dev: `mistral`.
- Code utilities (if applicable): `qwen2.5-coder:7b-instruct`.
- Retrieval embeddings: `nomic-embed-text` (future use in indexing/search).

## Verification

- Health: `curl http://localhost:11434/api/tags` shows pulled models.
- Chat smoke (Mixtral):

```bash
curl -s http://localhost:11434/api/chat -H 'Content-Type: application/json' \
  -d '{"model":"mixtral","messages":[{"role":"user","content":"Hello from XYLO"}]}' | jq
```

- App smoke (XYLO): After services up, post to backend:

```bash
curl -s -X POST http://localhost:8000/api/xylo/chat \
  -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' \
  -d '{"message":"Summarize compost data","llm_provider":"ollama_mixtral"}' | jq
```

## Notes

- Local models incur no external token charges; token accounting remains unaffected.
- To change Ollama host, set `OLLAMA_HOST` env in the backend.
- For GPU usage, adjust Docker runtime and container settings per Ollama documentation.
