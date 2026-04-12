#!/usr/bin/env bash
# Remote deploy script — executed on the production server via SSH stdin pipe.
set -e
mkdir -p /var/www/deepsoil-staging
cd /var/www/deepsoil-staging

echo "Logging into GHCR..."
docker logout ghcr.io || true
echo "${GHCR_TOKEN}" | docker login ghcr.io -u microbiogrow --password-stdin

echo "Pulling latest images..."
docker compose -f docker-compose.staging.yml pull

echo "Applying compose updates..."
echo "Removing any stale named containers..."
docker rm -f deepsoil_backend_staging 2>/dev/null || true
docker rm -f deepsoil_frontend_staging 2>/dev/null || true
docker rm -f deepsoil_xylo_staging 2>/dev/null || true
docker compose -f docker-compose.staging.yml up -d --remove-orphans

echo "Waiting for services to stabilize..."
sleep 10

echo "Checking backend health..."
BACKEND_PORT="$(docker exec deepsoil_backend_staging sh -lc 'printf "%s" "${PORT:-8000}"' 2>/dev/null || true)"
BACKEND_PORT="${BACKEND_PORT:-8000}"
if docker exec deepsoil_backend_staging curl -sf "http://localhost:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
  echo "Backend is healthy"
else
  echo "Backend health check failed. Showing last 100 log lines:"
  docker logs deepsoil_backend_staging --tail 100 2>&1 || true
  exit 1
fi

echo "Pruning dangling images..."
docker image prune -f

echo "Compose deployment complete"
