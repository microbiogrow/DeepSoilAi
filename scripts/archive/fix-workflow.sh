#!/bin/bash
sed -i '' -e 's/source .env/ /g' .github/workflows/deploy-compose.yml
sed -i '' -e 's/echo "$GHCR_PAT" | docker login/echo "${{ secrets.GHCR_PAT }}" | docker login/g' .github/workflows/deploy-compose.yml
