# Build stage
FROM oven/bun:1.3.5-alpine@sha256:7156fcc0cee0194d390bfaf7f0eeda9a5e383e70cc90f31aad3a2440a033d7dc AS builder

WORKDIR /app

# Copy package files
COPY package.json bun.lock ./

# Install dependencies
RUN bun install --frozen-lockfile --ignore-scripts

# Copy source files
COPY . .

# Build the application
RUN bun run build

# Production stage
FROM node:22.23.5-alpine@sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694 AS production

WORKDIR /app

# Copy built output from builder
COPY --from=builder --chown=node:node /app/.output /app/.output

# Set environment variables
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

# Expose the port
EXPOSE 3000

# Nothing is written to disk, so the server doesn't need root
USER node

# Start the server
CMD ["node", ".output/server/index.mjs"]
