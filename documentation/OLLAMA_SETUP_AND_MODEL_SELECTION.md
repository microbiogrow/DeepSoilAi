# Ollama Setup and Apache-2.0 Model Selection

> Temporary Demo Mode (February 2026)
>
> To ensure the XYLO demo runs fast and consistently, Ollama is temporarily disabled and the system uses OpenAI exclusively. When ready to re-enable Ollama on a dedicated server, simply:
>
> - Remove the `XYLO_DISABLE_OLLAMA=true` line from backend environments (docker-compose files or host env).
> - Uncomment the `ollama` and `ollama-init` services in `docker-compose.yml`, `docker-compose.staging.yml`, and `docker-compose.prod.yml`.
> - Optionally re-add `OLLAMA_HOST=http://ollama:11434` to backend service environments.
>
> No code was deleted—only guarded. All Ollama integrations remain in place.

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

## Disk Space Planning

Models take several gigabytes each when quantized for CPU. If disk space is tight:

- Start with a smaller set (e.g., `mistral` first); add `mixtral` later.
- Use the `OLLAMA_MODELS` env to control preload lists. Example: `OLLAMA_MODELS="mistral nomic-embed-text"`.
- Prune unused Docker images/containers to reclaim space:
  - `docker system df`
  - `docker image prune -a`
  - `docker container prune`
- Consider switching from a named volume to a bind mount on a larger disk. Steps:
  1. Stop services: `docker compose down`
  2. Find volume path: `docker volume inspect ollama_data_prod`
  3. Copy data to larger path: `rsync -a <volumeMount> /mnt/bigdisk/ollama`
  4. Update compose: replace `ollama_data_prod:/root/.ollama` with `/mnt/bigdisk/ollama:/root/.ollama`
  5. Start services: `docker compose up -d ollama`

Using `OLLAMA_MODELS` with `ollama-init` (gated by `OLLAMA_PRELOAD`):
- Set `OLLAMA_PRELOAD=true` and define `OLLAMA_MODELS` to a space-separated list.
- The init container will loop over and pull only the specified models.

## Image Pinning (Non-Technical Explanation)

"Pinning" the Ollama image means locking the container to a specific, known version instead of always pulling the latest. This helps with:

- Stability: deployments use the same tested version every time.
- Predictability: avoids unexpected changes if the upstream image is updated.
- Security posture: reduces supply chain risk by using a verified image digest.

How we pin (optional enhancement):
- Replace `image: ollama/ollama:latest` with a specific tag or a digest (a long unique identifier). We can record the chosen digest here for audit and repeatability.

If you want me to, I can pin the image to a specific digest and document it below.

## Tracking the Ollama Service

We manage Ollama via Docker Compose in three environments:
- Development: `ollama` + `ollama-init` (preload gated by `OLLAMA_PRELOAD`).
- Staging: `ollama` + `ollama-init` with persistent volume `ollama_data_staging`.
- Production: `ollama` + `ollama-init` with persistent volume `ollama_data_prod`.

Where to adjust later:
- Compose files: model list, health checks, volumes, ports.
- Backend config: `OLLAMA_HOST` environment variable.
- Entitlements: which provider IDs are allowed per plan.

Operational switch:
- `OLLAMA_PRELOAD=true` → preload models on startup via `ollama-init`.
- Omit or set to `false` → skip model downloads.
