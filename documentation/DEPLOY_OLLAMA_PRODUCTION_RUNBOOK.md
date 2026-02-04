# Deploying Ollama to Production (Step-by-Step)

This guide is written for non-technical operators to deploy the Ollama service alongside the backend. It uses Docker Compose and does not require installing Ollama directly on the server.

## Overview
- We run Ollama as a Docker container defined in `docker-compose.prod.yml`.
- Models can be preloaded automatically via an init step (controlled by `OLLAMA_PRELOAD=true`).
- The backend talks to Ollama over the internal network at `http://ollama:11434`.

## Prerequisites
- Access to the production server (SSH).
- Docker and Docker Compose installed.
- The production directory has the project files, including `docker-compose.prod.yml` and a `.env` file.
- Ensure port `11434` is allowed internally (Ollama API). External exposure is typically not required.

## One-Time Setup
1. SSH into the production server:
```bash
ssh <your-user>@<your-server-host>
```
2. Navigate to the project directory:
```bash
cd /var/www/deepsoil-current
```
3. Confirm Docker is running:
```bash
docker --version
docker compose version
```

## Start Ollama & Backend
1. (Optional) Enable model preloading for first-time setup:
```bash
export OLLAMA_PRELOAD=true
```
2. Start the services:
```bash
docker compose -f docker-compose.prod.yml up -d ollama ollama-init backend-prod
```
- `ollama`: starts the Ollama server.
- `ollama-init`: (optional) downloads selected models once and exits.
- `backend-prod`: starts the backend API.

3. Verify Ollama is responding:
```bash
curl -s http://localhost:11434/api/tags | jq
```
You should see a JSON list of tags/models. If empty, preloading may not be enabled or finished.

4. Verify backend can reach Ollama:
```bash
curl -s http://localhost:8000/api/xylo/health/llm | jq
```
Expect `{ ok: true, provider: "ollama", host: "http://ollama:11434", tags: [...] }`.

## Pull Models Manually (if needed)
If you skipped preloading or want to add models later:
```bash
# Enter the Ollama container
docker exec -it deepsoil_ollama_prod bash

# Inside the container, pull models
ollama pull mixtral
ollama pull mistral
ollama pull qwen2.5:14b-instruct
ollama pull qwen2.5-coder:7b-instruct
ollama pull nomic-embed-text
exit
```
Models are saved in the persistent volume `ollama_data_prod` and survive restarts.

## Common Operations
- Check logs:
```bash
docker logs -f deepsoil_ollama_prod
```
- Restart services:
```bash
docker compose -f docker-compose.prod.yml restart ollama backend-prod
```
- Stop services:
```bash
docker compose -f docker-compose.prod.yml down
```

## Notes & Safety
- You do **not** need to install Ollama directly on the server; Docker handles it.
- Model downloads can be large; prefer preloading during maintenance windows.
- Keep `OLLAMA_PRELOAD` off (`unset` or `false`) for normal restarts to avoid accidental re-downloads.
- The Ollama data is stored in the `ollama_data_prod` Docker volume.

## Troubleshooting
- Health check fails: ensure `backend-prod` and `ollama` are both running.
```bash
docker ps
```
- No models listed: run manual pulls above or set `OLLAMA_PRELOAD=true` and re-run `ollama-init`.
- Network issues: verify Docker network `shared-network` exists and firewall rules permit local communication.
