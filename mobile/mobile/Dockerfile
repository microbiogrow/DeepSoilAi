# Use a specific version of Node.js for reproducibility
FROM node:20-alpine AS base

# Install essential dependencies for building native modules
RUN apk add --no-cache \
    git \
    python3 \
    make \
    g++ \
    bash

# Set up the Expo environment
RUN npm install -g @expo/cli@latest @expo/ngrok@^4.1.0

# Set the working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Force a cache bust by adding a random, unique file before installing.
# This guarantees that npm ci runs every time we build.
ADD "https://www.random.org/cgi-bin/randbyte?nbytes=10&format=h" /dev/null

# Install all dependencies (including dev dependencies)
RUN npm ci

# Copy the entrypoint script and make it executable
COPY entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/entrypoint.sh
ENTRYPOINT ["entrypoint.sh"]

# Copy source code
COPY . .

# Create directories for development
RUN mkdir -p /app/src/{components,screens,services,api,utils,store,types,constants}

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8088/status || exit 1

# The default command to run, which will be passed to the entrypoint
CMD ["npx", "expo", "start"]

# =============================================================================
# BUILD STAGE (for production builds)
# ============================================================================= 