# Staging Environment Setup Checklist

**Status (2026-11-16): not completed.** The Proxmox staging stack was planned but never finished/deployed; `docker-compose.staging.yml` exists and `deploy-staging.yml` is dormant.

This document outlines the steps required to set up and configure the staging environment for DeepSoilAi.

## I. Prerequisites & Initial Setup

-   [ ] **Provision Staging Server/Droplet:**
    -   [ ] Create a new virtual machine or droplet dedicated to the staging environment.
    -   [ ] Ensure basic server setup is complete (OS updates, security hardening basics).
-   [ ] **DNS Configuration (Recommended):**
    -   [ ] Decide on a subdomain for staging (e.g., `staging.deepsoil.ai` or `dev.deepsoil.ai`).
    -   [ ] Create an A record in your DNS provider pointing this subdomain to the staging server's IP address.
-   [ ] **Create Staging Supabase Project:**
    -   [ ] Set up a new, separate Supabase project to serve as the backend database for the staging environment.
    -   [ ] Note down the Supabase URL, anon key, and service role key for this staging project.
-   [ ] **Stripe Account (Staging/Test Mode):**
    -   [ ] Ensure you have Stripe test API keys (publishable and secret) for the staging environment.
-   [ ] **GitHub Repository Branch Strategy:**
    -   [ ] Decide which branch will trigger deployments to staging (e.g., `main`, `develop`, or a dedicated `staging` branch). This will be used in the GitHub Actions workflow.

## II. Staging Server Configuration

-   [ ] **Install Docker & Docker Compose:**
    -   [ ] SSH into the staging server.
    -   [ ] Install Docker Engine ([Docker's official documentation](https://docs.docker.com/engine/install/)).
    -   [ ] Install Docker Compose ([Docker's official documentation](https://docs.docker.com/compose/install/)).
-   [ ] **Create Deployment Directory:**
    -   [ ] Create the directory where the compose file and env file will live (e.g., `/var/www/deepsoil-staging`).
    -   [ ] Ensure the SSH user used by GitHub Actions has write permissions to this directory.
-   [ ] **Set up SSH Access for GitHub Actions:**
    -   [ ] Generate an SSH key pair specifically for GitHub Actions deployments if you don't already have one you want to reuse.
    -   [ ] Add the public key to the `~/.ssh/authorized_keys` file of the user that GitHub Actions will SSH in as (e.g., `root` or a dedicated `deploy` user).
    -   [ ] Securely store the private key (this will become the `STAGING_SSH_PRIVATE_KEY` secret in GitHub).
-   [ ] **Create `.env.staging` File:**
    -   [ ] On the staging server, inside your deployment directory (e.g., `/var/www/deepsoil-staging/.env.staging`), create the environment file.
    -   [ ] Populate it with all necessary environment variables for the staging frontend and backend, using the credentials from your staging Supabase project and Stripe test account:
        -   `PORT` (for backend, e.g., 8001 to avoid conflict if on same machine as prod initially)
        -   `SUPABASE_URL` (staging Supabase project URL)
        -   `SUPABASE_SERVICE_ROLE_KEY` (staging Supabase project service role key)
        -   `STRIPE_SECRET_KEY` (staging Stripe secret key)
        -   `STRIPE_WEBHOOK_SECRET` (staging Stripe webhook secret)
        -   `FRONTEND_URL` (e.g., `http://<staging_server_ip>:3000` or `https://staging.yourdomain.com`)
        -   `NODE_ENV=production` (staging should mimic production)
        -   `NEXT_PUBLIC_SUPABASE_URL` (staging Supabase project URL)
        -   `NEXT_PUBLIC_SUPABASE_ANON_KEY` (staging Supabase project anon key)
        -   `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (staging Stripe publishable key)
        -   `NEXT_PUBLIC_API_URL` (e.g., `http://<staging_server_ip>:${PORT}/api` or `https://staging.yourdomain.com/api`)
        -   *Any other required environment variables specific to staging.*
    -   [ ] Ensure this file is NOT committed to Git (add `.env.staging` to your root `.gitignore` if not already present for other `.env.*` files).
-   [ ] **Create External Docker Network (if not existing):**
    -   [ ] Run `docker network create shared-network` on the staging server if the `shared-network` defined in `docker-compose.staging.yml` is intended to be a new, externally managed network for staging services. (If it's supposed to connect to an *existing* network from another compose setup, ensure that network is available).

## III. GitHub Actions Setup for Automated Staging Deployment

-   [ ] **Add GitHub Secrets (Parent repo: DeepSoilAi):**
    -   In your `DeepSoilAi` GitHub repository settings (Settings > Secrets and variables > Actions > New repository secret):
        -   [ ] `STAGING_SSH_HOST`: The IP address or hostname of your staging server.
        -   [ ] `STAGING_SSH_USERNAME`: The SSH username (e.g., `root` or a dedicated `deploy` user).
        -   [ ] `STAGING_SSH_PRIVATE_KEY`: The private SSH key that has access to the staging server.
-   [ ] **Confirm the deploy workflow matches the intended flow:**
    -   [ ] Workflow file: `.github/workflows/deploy-staging.yml`.
    -   [ ] Trigger branches: `staging` and `dev`.
    -   [ ] Deployment model: GitHub Actions SCPs only `docker-compose.staging.yml` to `/var/www/deepsoil-staging/`, then SSH runs `docker compose pull` + `docker compose up -d --remove-orphans`.
    -   [ ] IMPORTANT: This deploy does not `git pull` or clone code onto the server; the server must already have `/var/www/deepsoil-staging/.env.staging` present.
-   [ ] **Verify GHCR package access for staging deploy:**
    -   [ ] The `DeepSoilAi` repo must have Actions access to pull the private GHCR images used by `docker-compose.staging.yml`.
    -   [ ] If you ever see "login succeeded" but `docker compose pull` is denied, re-check GHCR package settings (Actions/repository access).

## IV. Nginx Configuration for Staging (Optional but Recommended)

*If you want to access staging via a subdomain (e.g., `staging.yourdomain.com`) and/or use HTTPS, set up Nginx as a reverse proxy.*

-   [ ] **Install Nginx:**
    -   [ ] On the staging server, run `sudo apt update && sudo apt install nginx`.
-   [ ] **Configure Nginx Server Block for Staging Frontend:**
    -   [ ] Create a new Nginx server block configuration file in `/etc/nginx/sites-available/staging-frontend` (or similar).
    -   [ ] Configure it to listen on port 80 (and 443 if using SSL).
    -   [ ] Set `server_name` to your staging subdomain (e.g., `staging.yourdomain.com`).
    -   [ ] Proxy requests (`proxy_pass`) to `http://localhost:3000` (where the `frontend-staging` Docker container listens).
    -   [ ] Include necessary proxy headers.
-   [ ] **Configure Nginx Server Block for Staging Backend (if accessed via path like `/api`):**
    -   [ ] Within the same server block (or a separate one if preferred for organization), add a `location /api/` block.
    -   [ ] Proxy requests (`proxy_pass`) to `http://localhost:${STAGING_BACKEND_PORT}` (where `STAGING_BACKEND_PORT` is the port your `backend-staging` container listens on, e.g., 8001).
    -   [ ] Include necessary proxy headers, handle websockets if needed by your backend.
-   [ ] **Enable Nginx Site:**
    -   [ ] Create a symbolic link from `/etc/nginx/sites-available/staging-frontend` to `/etc/nginx/sites-enabled/`.
    -   [ ] Test Nginx configuration: `sudo nginx -t`.
    -   [ ] Reload Nginx: `sudo systemctl reload nginx`.
-   [ ] **Set up SSL with Let's Encrypt (Certbot):**
    -   [ ] Install Certbot: `sudo apt install certbot python3-certbot-nginx`.
    -   [ ] Obtain and install SSL certificate: `sudo certbot --nginx -d staging.yourdomain.com`.
    -   [ ] Ensure Certbot auto-renewal is configured.

## V. Testing and Verification

-   [ ] **Trigger Staging Deployment:**
    -   [ ] Push a commit to the branch that triggers the `deploy-staging.yml` workflow.
    -   [ ] Monitor the GitHub Actions workflow run for success.
-   [ ] **Verify Staging Supabase Migrations:**
    -   [ ] Ensure your `apply-migrations-to-dev.yml` (or a new `apply-migrations-to-staging.yml` if you create one) correctly targets your *staging* Supabase instance and runs successfully.
-   [ ] **Access Staging Application:**
    -   [ ] Try accessing your staging frontend via its IP and port or the configured subdomain.
    -   [ ] Test backend API endpoints.
-   [ ] **Perform Full End-to-End Testing:**
    -   [ ] Test all critical user flows and features on the staging environment.

This checklist should guide you through the process. Remember to replace placeholders like `staging.yourdomain.com` or `<staging_server_ip>` with your actual values. 