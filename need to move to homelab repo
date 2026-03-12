# Plan: 5-Service Homelab Deployment Sprint

## Context

- Proxmox2 (HP Pavilion, `192.168.10.11`) — all new LXCs go here
- Existing Docker-LXC CT112 at `192.168.10.23` (Portainer CE 2.33.5 LTS)
- BigCapital on CT116 at `192.168.10.61`
- Forgejo on CT108 at `192.168.10.95`
- Twingate connector running on Dell node — to be replaced by Netbird (side-by-side, then cut over)
- Domain: `mbgai.io`, Traefik on Docker-LXC

---

## Phase 0 — Fix BigCapital (502 Bad Gateway)

Quick win — no new infrastructure needed.

1. SSH to BigCapital LXC: `ssh root@192.168.10.61`
2. Run: `docker restart big-capital-webapp-1`
3. Wait ~10s; verify:
   ```bash
   curl http://192.168.10.61:3000/api/auth/meta
   # Expected: {"signup_disabled":false}
   ```
4. **Root cause:** nginx webapp caches the upstream as "down" when the server container wasn't healthy at startup — documented in `containers/stacks/bigcapital-README.md` § 502 Troubleshooting
5. Update `bigcapital-stack.yml` with a note (or `depends_on` condition on `server`) to restart webapp if the server was slow to come up

---

## Phase 1 — New LXC Infrastructure on proxmox2 (repeatable pattern × 4)

| Service  | CT ID | Hostname   | IP               | CPU | RAM  | Disk |
|----------|-------|------------|------------------|-----|------|------|
| Netbird  | 117   | `netbird`  | `192.168.10.62`  | 2   | 2 GB | 20 GB |
| SearXNG  | 118   | `searxng`  | `192.168.10.63`  | 1   | 1 GB | 10 GB |
| FreshRSS | 119   | `freshrss` | `192.168.10.64`  | 1   | 512 MB | 10 GB |
| Odoo     | 121   | `odoo`     | `192.168.10.65`  | 2   | 4 GB | 30 GB |

*(CT 120 skipped — already used as VM on proxmox1)*

### Per-container setup steps (repeat for each):

1. Create unprivileged LXC on proxmox2 — Debian 12 template, assign CT ID + hostname + static IP + DNS
2. Start container, update packages:
   ```bash
   apt-get update && apt-get upgrade -y
   ```
3. Install Docker CE:
   ```bash
   curl -fsSL https://get.docker.com | sh && systemctl enable --now docker
   ```
4. Deploy Portainer agent:
   ```bash
   docker run -d -p 9001:9001 --name portainer_agent --restart=always \
     -v /var/run/docker.sock:/var/run/docker.sock \
     -v /var/lib/docker/volumes:/var/lib/docker/volumes \
     portainer/agent:2.21.5
   ```
5. In Portainer (`192.168.10.23:9000`) → Settings → Environments → Add → **Agent**
   - URL: `192.168.10.6X:9001`
   - Name: service name (e.g. `netbird`, `searxng`, etc.)

---

## Phase 2 — Service Stack Deployments

### 2A — Netbird (CT117, `192.168.10.62`)

Self-hosted Netbird management plane (management + signal + relay + dashboard).

- **Stack file:** `containers/stacks/netbird-stack.yml`
- **Services:** `netbirdio/management`, `netbirdio/signal`, `netbirdio/relay`, `netbirdio/dashboard`
- **Key config:**
  - `NETBIRD_DOMAIN=netbird.mbgai.io` (or `192.168.10.62.nip.io` fallback)
  - Disable SSO for homelab simplicity — use **setup keys** for peer enrollment
- **Exposed ports:**
  - `443` — Dashboard / Management API (HTTPS)
  - `10000/udp` — Signal server
  - `3478/udp` — Relay / STUN  
  - `33073/tcp` — Management gRPC
- **Volumes:** `management_data`, `signal_data`
- **README:** `containers/services/Netbird-Deployment-Record.md`

### 2B — SearXNG (CT118, `192.168.10.63`)

Privacy-respecting metasearch engine.

- **Stack file:** `containers/stacks/searxng-stack.yml`
- **Services:** `searxng/searxng:latest` + `redis:7-alpine`
- **Key config:**
  - `SEARXNG_BASE_URL=http://192.168.10.63:8080/`
  - Set `limiter: false` in `settings.yml` (internal-only deployment, no rate limiting needed)
- **Port:** `8080`
- **Volumes:** `searxng_config` (for custom `settings.yml`)
- **README:** `containers/services/SearXNG-Deployment-Record.md`

### 2C — FreshRSS (CT119, `192.168.10.64`)

Self-hosted RSS aggregator.

- **Stack file:** `containers/stacks/freshrss-stack.yml`
- **Service:** `freshrss/freshrss:latest` (SQLite — no separate DB container needed for single-user homelab)
- **Key env:**
  - `TZ=America/New_York`
  - `CRON_MIN=1,31`
- **Port:** `80`
- **Volumes:** `freshrss_data`, `freshrss_extensions`
- **README:** `containers/services/FreshRSS-Deployment-Record.md`

### 2D — Odoo (CT121, `192.168.10.65`)

Open-source ERP / accounting (v17.0 LTS).

- **Stack file:** `containers/stacks/odoo-stack.yml`
- **Services:** `odoo:17.0` + `postgres:15`
- **Ports:**
  - `8069` — Web interface
  - `8072` — Longpolling / live chat
- **Key env:** `HOST`, `USER`, `PASSWORD` for Odoo → Postgres connection; `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
- **Volumes:** `odoo_addons`, `odoo_data`, `odoo_postgres_data`
- **README:** `containers/services/Odoo-Deployment-Record.md`

---

## Phase 3 — Twingate → Netbird Migration

*Depends on Phase 2A (Netbird management server fully operational)*

1. **Install Netbird agent** on each node:
   - `proxmox1` (`192.168.10.10`)
   - `proxmox2` (`192.168.10.11`)
   - All active LXC containers (BigCapital, Forgejo, Docker-LXC, new LXCs)
2. **Connect each client** to the self-hosted management server using a setup key generated in the Netbird dashboard
3. **Verify mesh connectivity** — confirm all node-to-node paths work via Netbird tunnel IPs
4. **Parallel run** — run Netbird and Twingate side-by-side; confirm every existing service is reachable via Netbird before touching Twingate
5. **Cut over** — once stable (suggest ~1 week parallel run):
   - Remove Twingate connector container from Dell node
   - Archive / remove Twingate resource definitions from Twingate cloud account
   - Update all documentation that references Twingate

---

## Documentation Files to Create

| File | Purpose |
|------|---------|
| `containers/stacks/netbird-stack.yml` | Portainer stack — Netbird |
| `containers/stacks/searxng-stack.yml` | Portainer stack — SearXNG |
| `containers/stacks/freshrss-stack.yml` | Portainer stack — FreshRSS |
| `containers/stacks/odoo-stack.yml` | Portainer stack — Odoo |
| `containers/services/Netbird-Deployment-Record.md` | Ops reference — Netbird |
| `containers/services/SearXNG-Deployment-Record.md` | Ops reference — SearXNG |
| `containers/services/FreshRSS-Deployment-Record.md` | Ops reference — FreshRSS |
| `containers/services/Odoo-Deployment-Record.md` | Ops reference — Odoo |

---

## Key Decisions

- All new services get **dedicated LXCs on proxmox2** for isolation and better resource management
- Deployment pattern: LXC → Docker CE → Portainer agent → Portainer environment → Portainer stack (same as BigCapital / Forgejo)
- Twingate stays live in parallel until Netbird mesh is verified stable, then removed
- **Odoo version:** 17.0 (current LTS)
- **FreshRSS:** SQLite backend (single-user homelab — no separate DB container)
- **SearXNG:** limiter disabled (internal-only, no public exposure)
- **Netbird auth:** setup keys only (no SSO/OIDC required for homelab)
