#!/usr/bin/env bash
# Remote deploy script — executed on the production server via SSH stdin pipe.
set -e
cd /var/www/deepsoil-current

echo "Logging into GHCR..."
docker logout ghcr.io || true
echo "${GHCR_TOKEN}" | docker login ghcr.io -u microbiogrow --password-stdin

echo "Validating docker-compose.prod.yml before deployment..."
docker compose -f docker-compose.prod.yml config -q

echo "Pulling latest images..."
docker compose -f docker-compose.prod.yml pull

echo "Applying compose updates..."
echo "Removing any stale named containers..."
docker rm -f deepsoil_backend_prod 2>/dev/null || true
docker rm -f deepsoil_frontend_prod 2>/dev/null || true
docker rm -f deepsoil_xylo_prod 2>/dev/null || true
docker compose -f docker-compose.prod.yml up -d --remove-orphans

echo "Waiting for services to stabilize..."
sleep 10

echo "Checking backend health..."
BACKEND_PORT="$(docker exec deepsoil_backend_prod sh -lc 'printf "%s" "${PORT:-8000}"' 2>/dev/null || true)"
BACKEND_PORT="${BACKEND_PORT:-8000}"
if docker exec deepsoil_backend_prod curl -sf "http://localhost:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
  echo "Backend is healthy"
else
  echo "Backend health check failed. Showing last 100 log lines:"
  docker logs deepsoil_backend_prod --tail 100 2>&1 || true
  exit 1
fi

echo "Running post-deploy smoke checks..."
if ! docker ps --format '{{.Names}}' | grep -q '^deepsoil_backend_prod$'; then
  echo "Backend container is not running"
  docker ps -a --filter 'name=deepsoil_backend_prod' || true
  exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q '^deepsoil_frontend_prod$'; then
  echo "Frontend container is not running"
  docker ps -a --filter 'name=deepsoil_frontend_prod' || true
  exit 1
fi

echo "Checking xylo health..."
if docker exec deepsoil_xylo_prod curl -sf http://localhost:8100/health >/dev/null 2>&1; then
  echo "Xylo service is healthy"
else
  echo "WARNING: Xylo health check failed (non-fatal — check logs):"
  docker logs deepsoil_xylo_prod --tail 50 2>&1 || true
fi

if curl -sf "http://127.0.0.1:${BACKEND_PORT}/api/health" | grep -qi "healthy"; then
  echo "Backend host-port health check passed"
else
  echo "Backend host-port health check failed. Showing last 100 backend log lines:"
  docker logs deepsoil_backend_prod --tail 100 2>&1 || true
  exit 1
fi

if curl -sf "http://127.0.0.1:3000/" >/dev/null 2>&1; then
  echo "Frontend host-port check passed"
else
  echo "Frontend host-port check failed. Showing last 100 frontend log lines:"
  docker logs deepsoil_frontend_prod --tail 100 2>&1 || true
  exit 1
fi

echo "Pruning dangling images..."
docker image prune -f

echo "Compose deployment complete"
