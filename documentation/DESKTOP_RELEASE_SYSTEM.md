# Desktop Release System

How the DeepSoilAI Desktop app is versioned, built, published, and served to users.

---

## Overview

```
Developer bumps version (npm run version:patch)
        │
        ▼
Git tag (v1.0.x) pushed to GitHub
        │
        ▼
GitHub Actions (macos-latest runner)
  → compiles TypeScript
  → rebuilds native addons (better-sqlite3, canvas, ToupCam)
  → electron-builder creates DMG files
  → uploads DMGs to GitHub Releases as release assets
        │
        ▼
User visits deepsoil.ai/downloads
  → page calls /api/releases/latest  (reads GitHub Releases API)
  → user clicks Download
  → /api/releases/download proxies the DMG binary from GitHub → to browser
        │
        ▼
User's machine — no GitHub URLs ever exposed to the user
```

---

## Repo Layout

| Path | Purpose |
|---|---|
| `desktop/` | Electron app source |
| `desktop/sdk/toupcam/mac/libtoupcam.dylib` | ToupCam camera SDK (tracked in git — private repo) |
| `desktop/scripts/rebuild-native.js` | Rebuilds native Node addons for the installed Electron version |
| `desktop/scripts/simple-release.sh` | Local release helper (bump version, tag, push) |
| `.github/workflows/desktop-release.yml` | CI workflow that builds and publishes DMGs |
| `frontendv4/src/app/downloads/page.tsx` | Public `/downloads` page |
| `frontendv4/src/app/api/releases/latest/route.ts` | Returns parsed release data to the page |
| `frontendv4/src/app/api/releases/download/route.ts` | Streams the installer binary to the user |
| `frontendv4/src/lib/github-releases.ts` | Shared types, asset parser, fallback release constant |
| `frontendv4/src/components/features/downloads/PlatformCard.tsx` | Per-platform download card component |

---

## How to Release a New Version

Run from inside `desktop/`:

```bash
# Patch release (1.0.0 → 1.0.1)
npm run version:patch

# Minor release (1.0.0 → 1.1.0)
npm run version:minor

# Major release (1.0.0 → 2.0.0)
npm run version:major
```

The script (`desktop/scripts/simple-release.sh`) will:
1. Bump the version in `desktop/package.json`
2. Commit the bump
3. Create a git tag (`v1.0.1`)
4. Prompt you to push

Then push both the commit and the tag:

```bash
git push origin HEAD
git push origin v1.0.1
```

Pushing a `v*` tag automatically triggers the GitHub Actions workflow.

---

## GitHub Actions Workflow

File: `.github/workflows/desktop-release.yml`

**Triggers:**
- Push of any tag matching `v[0-9]*`
- Manual trigger via GitHub Actions UI (Actions → Desktop Release → Run workflow)

**What it does:**
1. Checks out the full repo (includes `desktop/sdk/` with the ToupCam dylib)
2. Pins Python 3.11 (required by node-gyp / distutils — removed in Python 3.12)
3. Installs Homebrew system libs needed by the `canvas` native addon (`cairo`, `pango`, etc.)
4. Runs `npm ci` in `desktop/`
5. Compiles TypeScript (`npm run build`)
6. Rebuilds native addons for Electron (`npm run rebuild-native`)
7. Runs `electron-builder --mac --publish always` which:
   - Packages arm64 and x64 DMGs
   - Creates a GitHub Release tagged with the version
   - Uploads both DMGs as release assets
8. Also saves DMGs as workflow artifacts (30-day retention)

**Re-running a failed workflow for an already-pushed tag:**

Since the tag is already pushed, pushing again won't re-trigger it. Use the manual trigger:
> GitHub → Actions → Desktop Release → Run workflow

---

## Download Infrastructure

### `/api/releases/latest`

- Fetches the latest release from the GitHub API
- Rewrites asset URLs from `github.com/...` to `/api/releases/download?assetName=...`
- Returns parsed platform download data to the frontend
- Caches for 5 minutes (`next: { revalidate: 300 }`)
- Falls back to `FALLBACK_RELEASE` constant (hardcoded v1.0.0) if GitHub API fails

**Repo:** `microbiogrow/DeepSoilAI`
**Requires:** `GITHUB_TOKEN` env var (PAT with `repo` scope) to access private repo assets

### `/api/releases/download`

- Accepts `?assetName=` and/or `?assetId=` query params
- Uses `GITHUB_TOKEN` to authenticate with the GitHub API
- Fetches the asset binary from GitHub and streams it directly to the user
- The user never sees a GitHub URL — all downloads appear to come from `deepsoil.ai`

### Middleware

`frontendv4/src/middleware.ts` exempts `/api/releases/*` from:
- The backend proxy (which forwards `/api/*` to `backend-prod:8000`)
- Auth redirect (downloads are public — no login required)

---

## Server Configuration

### Environment Variable

`GITHUB_TOKEN` must be set in `/var/www/deepsoil-current/.env` on the DigitalOcean server.

Create a **Classic PAT** at [github.com/settings/tokens](https://github.com/settings/tokens):
- Expiration: set a reminder to rotate annually
- Scope: `repo` (full repo access — required for private repo asset downloads)

```bash
# Add to server .env
ssh deepsoil
echo "GITHUB_TOKEN=ghp_yourtoken..." >> /var/www/deepsoil-current/.env
```

Restart the frontend container to pick up the new variable:

```bash
ssh deepsoil
cd /var/www/deepsoil-current
docker compose -f docker-compose.prod.yml up -d frontend-prod
```

### docker-compose.prod.yml

`GITHUB_TOKEN` is passed to the frontend container:

```yaml
frontend-prod:
  environment:
    - GITHUB_TOKEN=${GITHUB_TOKEN}
```

Docker Compose reads `GITHUB_TOKEN` from the `.env` file in the same directory.

---

## Native SDK Notes

### ToupCam (`libtoupcam.dylib`)

The ToupCam camera SDK dylib is **tracked directly in git** at `desktop/sdk/toupcam/mac/libtoupcam.dylib`.

- This is safe because the repo is private
- It means CI gets the dylib automatically on `git checkout` — no download step needed
- If you update the ToupCam SDK, replace the file and commit it

### Other Native Addons

`better-sqlite3`, `canvas`, `keytar`, and `sqlite3` are rebuilt from source during CI via `electron-rebuild`. The `canvas` addon requires system libraries (Cairo, Pango) which are installed via Homebrew in the workflow.

---

## Download Page

URL: `deepsoil.ai/downloads`

- Listed in the public nav header on the landing page and guide page
- Shows macOS (Available), Windows (Coming Soon), Linux (Coming Soon)
- Version number and release date are fetched live from `/api/releases/latest`
- Falls back gracefully to hardcoded v1.0.0 if the API is unreachable

To update the fallback version (shown when GitHub API is unreachable), edit `FALLBACK_RELEASE` in `frontendv4/src/lib/github-releases.ts`.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Download returns 503 | `GITHUB_TOKEN` not set on server | Add token to `.env`, restart container |
| Download returns 502 "Could not resolve latest release" | Token lacks `repo` scope, or token expired | Regenerate PAT with `repo` scope |
| Download returns 404 "Installer not found" | Asset name mismatch between fallback and actual release asset | Check asset filenames in GitHub Releases, update `FALLBACK_RELEASE` |
| Page shows fallback version (v1.0.0) | GitHub API unreachable or returning non-200 | Check token; the page still works, just shows stale version |
| Workflow fails: `Cannot detect repository` | `repository` field missing from `desktop/package.json` | Already fixed — `owner`/`repo` now explicit in build config |
| Workflow fails: `distutils` not found | Python 3.12+ on runner | Already fixed — workflow pins Python 3.11 |
| Workflow fails: `pangocairo not found` | Cairo/Pango not on runner | Already fixed — Homebrew install step in workflow |
| Workflow fails: ToupCam dylib not found | `sdk/` was gitignored | Already fixed — `sdk/` and `*.dylib` removed from `.gitignore` |
