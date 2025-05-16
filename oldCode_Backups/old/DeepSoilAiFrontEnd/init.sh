#!/bin/sh
# Remove any existing files except .git, Dockerfile, docker-compose.yml, and this script
find . -not -path './.git*' -not -name 'Dockerfile' -not -name 'docker-compose.yml' -not -name 'init.sh' -delete

# Initialize new Next.js app with TypeScript and Tailwind
npx create-next-app@latest . \
  --ts \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-npm 