const fs = require('fs');
let content = fs.readFileSync('docker-compose.staging.yml', 'utf8');

// Replace backend-staging network definition
content = content.replace(
  '    networks:\n      - sharednet',
  '    networks:\n      sharednet:\n        aliases:\n          - backend-staging'
);

// Add missing env variables to frontend-staging
content = content.replace(
  '    environment:\n      - NODE_ENV=production # Staging should mimic production\n      - NEXT_TELEMETRY_DISABLED=1 ',
  `    env_file:
      - ./.env.staging
    environment:
      - NODE_ENV=production # Staging should mimic production
      - NEXT_TELEMETRY_DISABLED=1
      - PORT=3000
      - BACKEND_PORT=\${PORT:-8000}
      - INTERNAL_BACKEND_API_URL=http://backend-staging:\${PORT:-8000}
      - XYLO_API_URL=http://backend-staging:\${PORT:-8000}`
);

fs.writeFileSync('docker-compose.staging.yml', content);
