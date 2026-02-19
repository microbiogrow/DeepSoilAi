## Step 2: Check What’s Running On Your Server (Simple)

Use these quick checks right after adding the A record. They tell you whether you’re on a Droplet (you manage the server) and which web server (Nginx/Apache/Caddy) is already there.

1) Am I on a self-managed server (Droplet) vs a managed platform?
- If you can SSH into the machine that the A record points to (the IPv4 you saw from `dig +short api.deepsoil.ai`), you’re on a self-managed server (Droplet). Keep following this section.
- If you don’t have a server to SSH into and you deployed with a managed service (DigitalOcean App Platform, Load Balancer, or another PaaS), skip to “Managed Platform Setup” below.

2) Identify the web server (run these on the server via SSH)
- Check if Nginx is installed/running:
```bash
which nginx || true
sudo systemctl status nginx --no-pager --full || true
```
- Check if Apache is installed/running:
```bash
which apache2 || which httpd || true
sudo systemctl status apache2 --no-pager --full || sudo systemctl status httpd --no-pager --full || true
```
- Check if Caddy is installed/running:
```bash
which caddy || true
sudo systemctl status caddy --no-pager --full || true
```
- See what is listening on web ports (80/443):
```bash
sudo ss -tulpn | grep -E ':(80|443)\b' || true
```
- If you use Docker, see if a proxy runs in a container (names like nginx/traefik/caddy):
```bash
docker ps --format '{{.Names}}  {{.Image}}  {{.Ports}}' || true
```

3) What the results mean (plain English)
- You see Nginx active: Great — we’ll add a site for `api.deepsoil.ai` and then enable HTTPS.
- You see Apache active: That’s fine — we’ll add a vhost in Apache instead.
- You see nothing on 80/443: No web server yet — we’ll install Nginx (simplest path).
- You see Docker with a proxy (nginx/traefik/caddy): We’ll add/adjust that proxy’s config for `api.deepsoil.ai`.

4) Next actions based on what you found
- Nginx present: Create a server block for `api.deepsoil.ai` that proxies to your API app port (often 127.0.0.1:8000), then get a Let’s Encrypt certificate.
- Apache present: Create a VirtualHost for `api.deepsoil.ai` with `ProxyPass` to your API app, then enable HTTPS with Let’s Encrypt.
- No web server: Install Nginx, add the proxy config, then get a certificate.
- Docker proxy: Update the proxy service config (compose/stack) to route `api.deepsoil.ai` to the API app, and enable HTTPS (via Let’s Encrypt or the proxy’s built-in ACME).

5) Health endpoint reminder (after routing works)
- Your API should serve `GET /v1/health` that returns a tiny JSON like `{ "status": "ok" }`.
- We’ll verify it with:
```bash
curl -sS https://api.deepsoil.ai/v1/health
```

See the sections below for exact Nginx/Apache examples and Let’s Encrypt steps. If you’re using a managed platform, jump to “Managed Platform Setup.”

## Nginx Setup (Droplet) — Proxy api.deepsoil.ai → Backend on :8000

What you have (from your server checks):
- Nginx is running and listening on ports 80 and 443.
- Your backend container exposes port 8000 on the host.

Goal: Make `https://api.deepsoil.ai` forward all requests to the backend on `127.0.0.1:8000` and get a valid SSL certificate.

Important: You’ll need sudo privileges to edit Nginx config and install a certificate. If your user can’t sudo, ask an admin to run these commands.

1) See if there’s already a site for api.deepsoil.ai
```bash
ls -1 /etc/nginx/sites-enabled || true
grep -R "server_name" /etc/nginx/sites-enabled /etc/nginx/conf.d 2>/dev/null || true
```

2) Create the Nginx server blocks
- Create file: `/etc/nginx/sites-available/api.deepsoil.ai`
```bash
sudo tee /etc/nginx/sites-available/api.deepsoil.ai >/dev/null <<'NGINX'
server {
  listen 80;
  listen [::]:80;
  server_name api.deepsoil.ai;

  # Redirect all HTTP to HTTPS
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl http2;
  listen [::]:443 ssl http2;
  server_name api.deepsoil.ai;

  # Temporary self-signed or existing certs can be placed here; certbot will replace these lines
  ssl_certificate     /etc/ssl/certs/ssl-cert-snakeoil.pem;
  ssl_certificate_key /etc/ssl/private/ssl-cert-snakeoil.key;

  # Increase upload size if needed (Supabase per-file ~10MB; set a bit higher)
  client_max_body_size 25m;

  # Forward everything to backend on host port 8000
  location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 300;
    proxy_send_timeout 300;
  }
}
NGINX
```

3) Enable the site and reload Nginx
```bash
sudo ln -s /etc/nginx/sites-available/api.deepsoil.ai /etc/nginx/sites-enabled/api.deepsoil.ai
sudo nginx -t
sudo systemctl reload nginx
```

4) Get a real SSL certificate with Let’s Encrypt
```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.deepsoil.ai
```
- Follow the prompts. Certbot will install the certificate and update the 443 block.
- Certificates auto-renew.

5) Verify routing and health
```bash
curl -i http://api.deepsoil.ai
curl -sS https://api.deepsoil.ai/v1/health
```
- If you don’t have `/v1/health` implemented yet, add a simple route in your backend that returns `{ "status": "ok" }`.

Tips:
- If your backend expects paths like `/api/v1/...`, that’s fine — the above forwards the full path unchanged. Your health would be at `/api/v1/health` in that case.
- If uploads fail due to size, adjust `client_max_body_size` to match your needs.

### Map public `/v1/...` to backend `/api/v1/...` (optional)
If your backend routes live under `/api` (dev often uses `http://localhost:8000/api`), but you want your public URL to be `https://api.deepsoil.ai/v1/...`, add this specific block before the generic `location /`:

```nginx
location /v1/ {
  # Rewrites /v1/... to /api/...
  proxy_pass http://127.0.0.1:8000/api/;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

Then reload Nginx:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

Now `https://api.deepsoil.ai/v1/health` will reach your backend route at `/api/v1/health`.

### Temporary health via Nginx (no backend change)
If your backend doesn’t yet expose a health route, you can return a simple JSON from Nginx so verification passes. Add this inside the HTTPS server block for `api.deepsoil.ai` and place it ABOVE the generic `location / { ... }` block:

```nginx
location = /v1/health {
  default_type application/json;
  return 200 '{"status":"ok","service":"api","version":"v1","via":"nginx"}';
}
```

Test and reload:
```bash
sudo nginx -t && sudo systemctl reload nginx
```

Then verify:
```bash
curl -sS https://api.deepsoil.ai/v1/health
```

Later, replace this with a real backend route (e.g., `/api/v1/health`) and remove the Nginx health location.

Note on containers (why `/api/v1/health` might 404):
- If your production backend runs from a container image (e.g., `ghcr.io/microbiogrow/deepsoilbackendv4:prod`), editing `server.ts` locally doesn’t change what’s running on the server.
- To expose `/api/v1/health` from the app, you must rebuild/push a new image and pull it on the server:
```bash
# On build machine
docker build -t ghcr.io/microbiogrow/deepsoilbackendv4:prod .
docker push ghcr.io/microbiogrow/deepsoilbackendv4:prod

# On the server
docker pull ghcr.io/microbiogrow/deepsoilbackendv4:prod
docker restart deepsoil_backend_prod
```
- Until then, the Nginx stub keeps health green.

### Cleanup: remove Nginx health stub and pick your public base path
Once your app returns JSON at `/api/v1/health`, you can remove the temporary Nginx health block and choose whether your public URLs are `/v1/...` or `/api/v1/...`.

1) Edit the HTTPS server block for `api.deepsoil.ai` and delete the exact line block:
```nginx
location = /v1/health {
  default_type application/json;
  return 200 '{"status":"ok","service":"api","version":"v1","via":"nginx"}';
}
```

2) Option A — keep `/api/v1/...` publicly (simplest)
- Do nothing else. Your public health lives at `/api/v1/health`.

3) Option B — expose `/v1/...` publicly by mapping to app `/api/`
- Add this before the generic `location /` block:
```nginx
location /v1/ {
  proxy_pass http://127.0.0.1:8000/api/;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;
}
```

4) Reload and verify
```bash
sudo nginx -t && sudo systemctl reload nginx
curl -sS https://api.deepsoil.ai/api/v1/health
curl -sS https://api.deepsoil.ai/v1/health # (only if Option B)
```

Pick one approach and document it in the spec so clients use a single base path consistently.

# Cloud Sync URLs & DNS Setup (DeepSoilAI)

Purpose: Confirm and operationalize production/staging API base URLs behind Cloudflare.

## Proposed Base URLs
- Production API: https://api.deepsoil.ai/v1
- Staging API: https://staging.api.deepsoil.ai/v1
- Web app: https://www.deepsoil.ai
- Development: http://localhost:8000/api

## DNS Provider (Hostinger)
### Step-by-Step (Production)
1. Identify API origin:
  - Option A: IPv4/IPv6 of your API/load balancer.
  - Option B: Managed host name (e.g., `api-prod.yourhost.com`).
2. Create records in Hostinger (Domains → DNS → Manage Zone):
  - Type: `A`
  - Name: `api`
  - Content (Points to): `<YOUR_API_IPV4>`
  - TTL: `300`
  - Optional: add `AAAA` with IPv6 if available.
  - Alternative: Type `CNAME`, Name `api`, Content `<your-managed-origin-host>`, TTL `300`.
3. Create staging records (optional, recommended):
  - Type: `A` or `CNAME`
  - Name: `staging.api`
  - Content: `<YOUR_STAGING_ORIGIN>`
  - TTL: `300`
4. Propagation check:
  - Use dig/nslookup to verify resolution:
```
dig +short api.deepsoil.ai
dig +short staging.api.deepsoil.ai
```
5. TLS Certificates (Hostinger → SSL):
  - Install certs for `api.deepsoil.ai` and `staging.api.deepsoil.ai`.
  - Prefer wildcard `*.deepsoil.ai` if available, else individual certs.
  - Verify:
```
curl -I https://api.deepsoil.ai
curl -I https://staging.api.deepsoil.ai
```
6. Routing alternative (path-based API):
  - If you choose `https://www.deepsoil.ai/api/v1`, no new DNS needed.
  - Ensure web server/reverse proxy routes `/api/` to your backend.

### What to fill in (summary)
- `api` A/CNAME → your production API origin (IP or host)
- `staging.api` A/CNAME → your staging API origin (IP or host)
- TTL `300` (5 minutes) for faster changes while setting up

### Propagation notes
- DNS changes can take up to 24–48 hours globally, but usually 5–30 minutes.
- If `dig +short api.deepsoil.ai` returns empty, wait and recheck.

## Health Endpoint
- Expose `GET /v1/health` that returns `{ "status": "ok", "timestamp": "..." }`.
- Quick checks:
```
curl -sS https://api.deepsoil.ai/v1/health | jq .
curl -sS https://staging.api.deepsoil.ai/v1/health | jq .
```
If not yet deployed, ensure your backend exposes `/v1/health` and returns:
```
{
  "status": "ok",
  "timestamp": "2026-02-03T00:00:00Z"
}
```

## CORS Configuration
- Allow origin: https://www.deepsoil.ai
- Allow methods: GET, POST, PATCH, DELETE, OPTIONS
- Allow headers: Authorization, Content-Type
- Preflight test:
```
curl -i -X OPTIONS https://api.deepsoil.ai/v1/samples \
  -H "Origin: https://www.deepsoil.ai" \
  -H "Access-Control-Request-Method: GET"
```
Expected headers include `Access-Control-Allow-Origin: https://www.deepsoil.ai`.

## Supabase Auth & Storage
- Auth (Allowed Redirect URIs):
  - deepsoilai://auth-callback
  - http://127.0.0.1:<loopback-port>/auth/callback
- Web Origins: https://www.deepsoil.ai (and your API origin if applicable)
- Storage CDN URL pattern:
  - https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path>
- Confirm bucket names and expected `media_url` format.

### Storage Signed URL Endpoints (Scaffold)

- Signed download: POST https://api.deepsoil.ai/api/v1/storage/signed-download
  - Body: `{ bucket, path, expiresInSeconds }`
  - Response: `{ url, expiresAt }`
  - Requires server env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

- Presigned upload: POST https://api.deepsoil.ai/api/v1/storage/presigned-upload
  - Body: `{ bucket, path }`
  - Response: `{ url, token }`
  - Client completes upload using Supabase SDK or server-side proxy.

Notes:
- If service role env vars are missing, endpoints return 501 to indicate not configured.
- Bucket visibility can remain unchanged; these endpoints allow a future switch to private without breaking clients.

### Information to collect
- Supabase project base URL (e.g., `https://abc123.supabase.co`)
- Public bucket name for media (e.g., `deepsoil-media`)
- Expected path convention (e.g., `media/<sampleId>/slide-<slideId>/<filename>`) 

## Approval Gate Checklist
- [ ] DNS records live for `api.deepsoil.ai` and `staging.api.deepsoil.ai`
- [ ] TLS valid for both subdomains
- [ ] `/v1/health` returns status OK
- [ ] CORS preflight succeeds from `https://www.deepsoil.ai`
- [ ] Supabase origins & redirects configured
- [ ] Storage CDN path confirmed

Once all boxes are checked, mark Phase 0 Review & Approval Gate complete and proceed to Phase 1 (schema audit & migrations).
