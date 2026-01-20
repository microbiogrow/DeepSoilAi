# Production Containerization & Secrets Hardening Plan

Date: January 19, 2026
Owner: Platform Ops / Security
Related Task: Containerized prod + secrets hardening

---

## Goals
- Eliminate manual SSH configuration in production.
- Standardize immutable, reproducible deployments using containers.
- Centralize and harden secrets management.
- Reduce attack surface with least‑privilege runtime and read‑only filesystems.
- Improve observability, auditability, and rollback speed.

## Benefits
- Consistency: Same artifact across dev/staging/prod; no drift.
- Security: Non‑root containers, minimized capabilities, read‑only FS, network policies.
- Secrets hygiene: Managed via a dedicated store (Vault/Cloud Secrets) instead of local files.
- Auditability: CI/CD logs and image tags vs opaque SSH changes.
- Reliability: Fast rollbacks and controlled resource limits.

## Scope & Assumptions
- Leverage existing Dockerfiles and Compose files.
- Start with Docker Compose in prod; consider migration to Kubernetes later.
- Secrets handled via Compose/Kubernetes secrets or cloud secret managers.
- TLS termination at ingress; internal traffic limited by policy as feasible.

## Implementation Plan (Phased)

### Phase 1: Containerize current production
- Use existing artifacts:
  - Backend Dockerfile: deepsoilbackendv4/Dockerfile
  - Compose files: docker-compose.prod.yml, docker-compose.staging.yml, docker-compose.yml
- Introduce a dedicated prod env file (.env.prod) for non‑secret configuration.
- Bring up services with Compose; verify health endpoints and logs.

### Phase 2: Centralize secrets
- Move AI provider keys and other secrets out of .env files:
  - Options: Docker/Compose secrets, Kubernetes Secrets, Vault, AWS/GCP/Azure Secrets.
- Prefer runtime injection via `*_FILE` pattern or orchestrator‑native mounts rather than baking secrets into images.
- Update service startup to read secrets from files/secret stores.

### Phase 3: Runtime hardening
- Run containers as a non‑root user; drop Linux capabilities.
- Enable seccomp/AppArmor profiles if supported by the host.
- Remount read‑only root filesystem; allow writable subpaths only as needed (e.g., /tmp).
- Pin and scan base images; prefer minimal/distroless bases.

### Phase 4: Policy & observability
- Add network policies to restrict east‑west traffic.
- Standardize resource limits/requests (CPU/memory) to contain blast radius.
- Centralize logs/metrics/traces; standardize structured logging.
- Enforce image signing and vulnerability scanning in CI.

### Phase 5: CI/CD rollout
- Build, tag, and push images in CI.
- Deploy via pipeline to staging → prod with approvals.
- Maintain rollbacks by re‑deploying prior image tags.

## Recommendations & Best Practices
- Use 12‑factor config: non‑secret config via env vars; secrets via secret stores.
- Do not embed secrets into images or commit them to repos.
- Prefer distroless or alpine with careful selection and CVE scanning.
- Keep images small; cache dependencies; pin versions.
- Validate health probes and add readiness gates to avoid serving before ready.
- TLS everywhere; consider service mTLS for sensitive internal traffic.

## Quick Start (Compose)

1) Create prod env file with non‑secret values:
```
# .env.prod (example)
PORT=3001
NODE_ENV=production
XYLO_ENABLE_PROVIDER_FALLBACK=false
```

2) Launch prod stack:
```
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d
```

3) Check status and logs:
```
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f
```

4) Compose secrets example (to wire later):
```
# docker-compose.prod.yml (snippet)
secrets:
  anthropic_api_key:
    file: ./secrets/anthropic_api_key
  openai_api_key:
    file: ./secrets/openai_api_key

services:
  backend:
    secrets:
      - anthropic_api_key
      - openai_api_key
    environment:
      ANTHROPIC_API_KEY_FILE: /run/secrets/anthropic_api_key
      OPENAI_API_KEY_FILE: /run/secrets/openai_api_key
```

## Risks & Rollback
- Risk: Misconfigured secrets paths → startup failures.
  - Mitigation: Validate secrets presence in pre‑start checks; fail fast.
- Risk: Overly strict runtime policies → unexpected failures.
  - Mitigation: Gradual hardening with canaries; profile required capabilities.
- Rollback: Re‑deploy previous image tag and env; maintain last‑known‑good Compose/K8s manifests.

## Dependencies & Config
- Registry access and credentials.
- Secret manager selection and bootstrap.
- Host support for seccomp/AppArmor and cgroups.
- Monitoring stack ready for logs/metrics/traces.

## Acceptance Criteria
- All prod services run from container images; no manual SSH edits required.
- Secrets are injected from a centralized mechanism; no secrets in repo or baked into images.
- Containers run as non‑root with read‑only root filesystem.
- CI/CD builds and deploys images; rollback uses prior tags.

---

## References
- Backend Dockerfile: deepsoilbackendv4/Dockerfile
- Compose: docker-compose.prod.yml
- Existing doc: PRODUCTION_SECURITY_AND_DEPLOYMENT_OVERVIEW.md
