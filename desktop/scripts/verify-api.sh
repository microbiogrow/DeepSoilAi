#!/usr/bin/env bash
set -euo pipefail

# Simple verifier for DeepSoilAI API DNS + TLS + health
# Usage: ./scripts/verify-api.sh

PROD_HOST="api.deepsoil.ai"
STAGE_HOST="staging.api.deepsoil.ai"

echo "== DNS =="
for host in "$PROD_HOST" "$STAGE_HOST"; do
  echo "Checking $host"
  if dig +short "$host" | sed -n '1p' | grep -qE '^[0-9A-Fa-f:.]+'; then
    dig +short "$host"
  else
    echo "(no records yet)"
  fi
done

echo "\n== TLS HEADERS =="
for host in "$PROD_HOST" "$STAGE_HOST"; do
  echo "curl -I https://$host"
  if curl -I -sS "https://$host" >/dev/null; then
    echo "OK"
  else
    echo "(TLS not ready or host unreachable)"
  fi
done

echo "\n== Health Endpoint =="
for host in "$PROD_HOST" "$STAGE_HOST"; do
  url="https://$host/v1/health"
  echo "GET $url"
  if curl -sS "$url" | jq .; then
    echo "OK"
  else
    echo "(health endpoint not responding)"
  fi
done

echo "\nDone."