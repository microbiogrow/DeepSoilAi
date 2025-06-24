# DeepSoil AI Mobile App - Dockerfile
# Multi-stage build for development and production environments

# =============================================================================
# BASE IMAGE - Node.js with Expo CLI
# =============================================================================
FROM node:20-alpine AS base

# Install system dependencies for React Native and Expo
RUN apk add --no-cache \
    git \
    python3 \
    make \
    g++ \
    bash \
    curl \
    && rm -rf /var/cache/apk/*

# Install global dependencies
RUN npm install -g @expo/cli@latest @expo/ngrok@^4.1.0

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# =============================================================================
# DEVELOPMENT STAGE
# =============================================================================
FROM base AS development

# Install all dependencies (including dev dependencies)
RUN npm ci

# Copy source code
COPY . .

# Create directories for development
RUN mkdir -p /app/src/{components,screens,services,api,utils,store,types,constants}

# Expose Expo development server ports
# 8081 - Metro bundler
# 19000 - Expo DevTools
# 19001 - Expo DevTools (secure)
# 19002 - Expo DevTools (LAN)
EXPOSE 8081 19000 19001 19002

# Set environment variables for development
ENV NODE_ENV=development
ENV EXPO_DEVTOOLS_LISTEN_ADDRESS=0.0.0.0
ENV EXPO_CLI_NO_TELEMETRY=1

# Health check for development server
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8081/status || exit 1

# Start Expo development server
CMD ["npm", "start"]

# =============================================================================
# BUILD STAGE (for production builds)
# =============================================================================
FROM base AS build

# Install only production dependencies
RUN npm ci --only=production

# Copy source code
COPY . .

# Build the app for production
RUN npm run build

# =============================================================================
# PRODUCTION STAGE (for serving built app)
# =============================================================================
FROM nginx:alpine AS production

# Copy built app from build stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Expose port 80
EXPOSE 80

# Start nginx
CMD ["nginx", "-g", "daemon off;"] 