# DeepSoil AI Mobile App - Dockerfile
# Multi-stage build for development and production environments

# =============================================================================
# BASE IMAGE - Node.js with Expo CLI
# =============================================================================
FROM node:20-alpine AS base

# Install essential dependencies for building native modules
RUN apk add --no-cache \
    git \
    python3 \
    make \
    g++ \
    bash \
    curl

# Install global dependencies
RUN npm install -g @expo/cli@latest

# Set the working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies
RUN npm ci

# =============================================================================
# DEVELOPMENT STAGE
# =============================================================================
FROM base AS development

# Accept build arguments for Supabase keys
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY

# Set the environment variables from the build arguments
ENV EXPO_PUBLIC_SUPABASE_URL=${EXPO_PUBLIC_SUPABASE_URL}
ENV EXPO_PUBLIC_SUPABASE_ANON_KEY=${EXPO_PUBLIC_SUPABASE_ANON_KEY}

# Copy the entrypoint script and make it executable
COPY scripts/entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/entrypoint.sh
ENTRYPOINT ["entrypoint.sh"]

# Copy source code
COPY . .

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

# Health check for development server, pointing to the metro bundler status endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8081/status || exit 1

# Expose the port the app runs on
EXPOSE 8081

# Command to run the application
CMD ["npm", "start", "--", "--clear"]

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