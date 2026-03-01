## Plan: Diagnose & Fix Persistent 502/503 Production Errors

**TL;DR** — The frontend hardening code **is deployed and working correctly** (the error messages "Service temporarily unavailable" and the Retry buttons on the screenshot confirm this). The actual problem is that **the backend container is unreachable from the frontend container**. The 502s come from middleware's `catch` block (network-level fetch failure = DNS/TCP unreachable, NOT an HTTP error response), and the 503 on `/api/plantings` is the circuit breaker tripping after the first 3 failures. There are two separate problems to solve: (1) the backend is likely down, and (2) the frontend deploy's `docker image prune -af` may be destroying the backend image while it's stopped.

**Root Cause Analysis**

The screenshot proves the deployed code is functioning as designed:
- "Service temporarily unavailable. Please try again in a moment." → The `mapGardenError()` function in [RecentGardenActivityFeed.tsx](frontendv4/src/components/account-overview/RecentGardenActivityFeed.tsx#L17-L33) is correctly mapping backend proxy errors
- Retry buttons appear on all cards → Phase D hardening is working
- The 503 on `/api/plantings` = the circuit breaker opening after 3 failures → Phase A hardening is working

The 502 "Backend proxy error" originates from the `catch` block at [middleware.ts#L413-L425](frontendv4/src/middleware.ts#L413) — this only fires when `fetch()` **throws** (connection refused / DNS failure), not when the backend returns a bad status. This means `http://backend-prod:8000` is unreachable at the network level.

**Three likely causes (in order of probability):**

1. **Backend container is stopped/crashed** — The frontend CI/CD runs `docker compose up -d --no-deps --force-recreate frontend-prod` followed by `docker image prune -af`. The `--no-deps` flag means the backend is never started. If the backend had previously crashed (OOM, uncaught exception, etc.), it stays down. Worse, `docker image prune -af` removes **all unused images** — if the backend container is stopped, its image becomes "unused" and gets deleted, preventing `restart: always` from ever bringing it back.

2. **Docker network mismatch** — The `shared-network` is declared `external: true` in [docker-compose.prod.yml](docker-compose.prod.yml#L109). If it was inadvertently removed and recreated, existing containers may still reference the old network ID.

3. **PORT variable contamination** — In [docker-compose.prod.yml#L22](docker-compose.prod.yml#L22), `INTERNAL_BACKEND_API_URL=http://backend-prod:${PORT:-8000}`. The `${PORT}` is resolved at **Compose interpolation time** (host shell). If the server's `.env` file has `PORT=3000` (or any non-8000 value), the frontend would be trying to reach `http://backend-prod:3000` while the backend listens on 8000.

**Steps**

### Step 1: SSH into the droplet and diagnose (IMMEDIATE)

Run these commands on the DigitalOcean server to determine which of the 3 causes it is:

```bash
# 1. Check if backend container is running
docker ps -a | grep backend

# 2. Check backend container logs (if it exists)
docker logs deepsoil_backend_prod --tail 50 2>&1

# 3. Check the docker network
docker network inspect shared-network 2>/dev/null | head -30

# 4. Check what PORT resolves to on the host
grep -i "^PORT=" /var/www/deepsoil-current/.env

# 5. Test connectivity from frontend to backend
docker exec deepsoil_frontend_prod sh -c "curl -s -o /dev/null -w '%{http_code}' http://backend-prod:8000/api/health" 2>&1

# 6. Check if backend image still exists
docker images | grep deepsoilbackendv4
```

### Step 2: Fix based on diagnosis

**If backend container is stopped/missing:**
```bash
cd /var/www/deepsoil-current
docker compose -f docker-compose.prod.yml pull backend-prod
docker compose -f docker-compose.prod.yml up -d backend-prod
```

**If PORT is wrong in `.env`:** Remove or correct the `PORT` entry, then restart both services.

**If network is broken:**
```bash
docker compose -f docker-compose.prod.yml down
docker network create shared-network 2>/dev/null || true
docker compose -f docker-compose.prod.yml up -d
```

### Step 3: Fix `docker image prune -af` in CI/CD (prevents recurrence)

In [deploy.yml#L145](frontendv4/.github/workflows/deploy.yml#L145), `docker image prune -af` deletes ALL unused images including the backend's. Change to only prune dangling (untagged) layers:

```yaml
# Instead of: docker image prune -af
# Use: Only prune dangling images (untagged layers), not all unused images
docker image prune -f
```

Or add the backend container health check before pruning:
```yaml
docker compose -f docker-compose.prod.yml up -d backend-prod
docker image prune -af
```

### Step 4: Harden the PORT variable in `docker-compose.prod.yml`

Replace the ambiguous `${PORT:-8000}` with an explicit `BACKEND_PORT` variable in [docker-compose.prod.yml](docker-compose.prod.yml):
- Backend `ports:` → `"${BACKEND_PORT:-8000}:${BACKEND_PORT:-8000}"`
- Frontend `INTERNAL_BACKEND_API_URL` → `http://backend-prod:${BACKEND_PORT:-8000}`
- This eliminates the risk of the frontend's `PORT=3000` leaking into Compose-level interpolation

### Step 5: Add backend health verification to frontend deploy

Add a step after the SSH deploy to verify the backend is reachable, and if not, restart it:

```yaml
script: |
  cd /var/www/deepsoil-current

  # ... existing frontend deploy steps ...

  # Verify backend is running, restart if needed
  if ! docker exec deepsoil_backend_prod curl -sf http://localhost:8000/api/health > /dev/null 2>&1; then
    echo "Backend not healthy, restarting..."
    docker compose -f docker-compose.prod.yml up -d backend-prod
    sleep 5
  fi

  # Safe prune: only remove dangling (untagged) images
  docker image prune -f
```

**Verification**
- SSH into droplet → `docker ps` shows both `deepsoil_frontend_prod` and `deepsoil_backend_prod` running
- `docker exec deepsoil_frontend_prod curl http://backend-prod:8000/api/health` returns 200
- Dashboard at deepsoil.ai/account-overview shows data in all activity cards (no 502/503)
- Console shows 0 errors related to "Backend proxy error"

**Decisions**
- `docker image prune -f` over `-af`: `-f` only removes dangling (untagged) layers, not full unused images — much safer when multiple services share a compose file
- `BACKEND_PORT` variable: matches the dev compose pattern which already uses `${BACKEND_PORT}`
- Backend health check in deploy: defensive programming — the CI/CD should never leave production in a broken state
