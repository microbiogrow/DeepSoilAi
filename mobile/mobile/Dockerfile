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