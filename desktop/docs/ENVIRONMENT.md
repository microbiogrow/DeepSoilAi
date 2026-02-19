# Environment Setup

This guide explains how environment variables are used across the desktop app and how to configure them for development.

## Renderer (Vite)
The React renderer reads variables from `.env.*` files via `import.meta.env`.

- Required:
  - `VITE_SUPABASE_URL`: Your Supabase project URL, e.g. `https://<project-id>.supabase.co`
  - `VITE_SUPABASE_ANON_KEY`: Your Supabase anon key
- Optional:
  - `VITE_API_BASE_URL`: Base URL for renderer-side fetches (Monitoring page). Defaults to `http://localhost:8800/api/v1`.

Place these in the project root in `.env.local` (not committed). You can copy from `.env.example`:

```
cp .env.example .env.local
# edit .env.local and fill your values
```

Important: Restart the Vite dev server after editing env files so changes are picked up.

## Electron Main Process
The Electron main process does not read `.env.*` files. Provide process environment variables when launching dev:

- `API_BASE`: Base URL for main-process sync/outbox calls.

Example:
```
API_BASE=http://localhost:8800/api/v1 npm run dev
```

## Supabase OAuth Deep Link
If using OAuth (Google/GitHub), ensure Supabase Auth settings include a redirect URL for the desktop deep link:

- `deepsoilai://auth-callback`

## Development vs Production
- In development, use `.env.local` for Vite and shell-exported env for Electron main.
- In production builds, configure `API_BASE` via your packaging or runtime environment; Vite variables are baked at build time.

## Troubleshooting
- Env changes not applying: Stop and restart `npm run dev`.
- Sign-in errors mentioning missing Supabase env: Verify `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` exist in `.env.local`.
- Monitoring page pointing to wrong API: Set `VITE_API_BASE_URL` to your desired endpoint.
