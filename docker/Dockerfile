# syntax=docker/dockerfile:1
# =============================================================================
# Wehadir backend — monorepo Next.js service image
#
# Build one service by overriding the build arg:
#   docker build --build-arg APP_PATH=apps/gateway .
#
# In Coolify: Dockerfile-based app, Dockerfile location = docker/Dockerfile,
# Build context = repo root, Build arg APP_PATH = apps/<service>.
#
# Services:
#   apps/gateway             -> port 3001
#   apps/auth-service        -> port 4001
#   apps/hr-service          -> port 4002
#   apps/attendance-service  -> port 4003
# =============================================================================

# ---------------------------------------------------------------------------
# Build-time env defaults.
# lib/env.ts is evaluated when Next.js prerenders at build time, so values must
# exist during `next build`. They are DUMMY placeholders — real values are set
# at runtime by Coolify (env vars), which always take precedence.
# ---------------------------------------------------------------------------
ARG APP_PATH=apps/gateway
ARG APP_PORT=3000
ARG BETTER_AUTH_SECRET="build-only-dummy-secret-not-used-at-runtime"
ARG BETTER_AUTH_URL="http://localhost:4001"
ARG AUTH_SERVICE_URL="http://auth-service:4001"
ARG HR_SERVICE_URL="http://hr-service:4002"
ARG ATTENDANCE_SERVICE_URL="http://attendance-service:4003"

# ---------------------------------------------------------------------------
# Stage 1: deps — install workspace dependencies with a clean lockfile layer
# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps
WORKDIR /app
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
# Copy every workspace manifest so `npm ci` can resolve the full lockfile
COPY package.json package-lock.json ./
COPY apps/gateway/package.json apps/gateway/
COPY apps/auth-service/package.json apps/auth-service/
COPY apps/hr-service/package.json apps/hr-service/
COPY apps/attendance-service/package.json apps/attendance-service/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/
RUN npm ci --include=dev

# ---------------------------------------------------------------------------
# Stage 2: build — compile the requested Next.js service to standalone output
# ---------------------------------------------------------------------------
FROM deps AS build
ARG APP_PATH
ARG APP_PORT
ARG DATABASE_URL="mysql://build:build@localhost:3306/build"
ARG BETTER_AUTH_SECRET
ARG BETTER_AUTH_URL
ARG AUTH_SERVICE_URL
ARG HR_SERVICE_URL
ARG ATTENDANCE_SERVICE_URL
ENV DATABASE_URL=$DATABASE_URL \
    BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET \
    BETTER_AUTH_URL=$BETTER_AUTH_URL \
    AUTH_SERVICE_URL=$AUTH_SERVICE_URL \
    HR_SERVICE_URL=$HR_SERVICE_URL \
    ATTENDANCE_SERVICE_URL=$ATTENDANCE_SERVICE_URL \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY . .
# Prisma 7 client (prisma-client generator) into packages/db/src/generated
RUN npx prisma generate --schema=packages/db/prisma/schema.prisma \
 && npm run build --workspace=@wehadir/$(basename "$APP_PATH")

# ---------------------------------------------------------------------------
# Stage 3: runner — minimal standalone server
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runner
ARG APP_PATH
ARG APP_PORT
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=$APP_PORT \
    APP_PATH=$APP_PATH
WORKDIR /app
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs

# Standalone output is rooted at the monorepo root (outputFileTracingRoot):
# server.js lives at apps/<service>/server.js inside the copied tree.
COPY --from=build --chown=nextjs:nodejs /app/${APP_PATH}/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/${APP_PATH}/.next/static ./${APP_PATH}/.next/static

USER nextjs
EXPOSE ${APP_PORT}
# standalone server.js respects PORT/HOSTNAME env vars
CMD ["sh", "-c", "node ${APP_PATH}/server.js"]
