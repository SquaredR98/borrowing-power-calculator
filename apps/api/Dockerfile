# Back-end image. Build from the repo root (it needs the workspace):
#   docker build -f apps/api/Dockerfile -t borrowing-power-api .
# Run:
#   docker run -p 4000:4000 -e DATABASE_URL=... -e WEB_ORIGIN=... borrowing-power-api

# ── 1. Build: install the workspace, build shared + api, then copy out a lean prod bundle ──
FROM node:24-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /repo

COPY . .
# Installs api + its workspace dependency (shared). The root postinstall builds
# packages/shared and generates the Prisma client.
RUN pnpm install --frozen-lockfile --filter "@bp/api..."
RUN pnpm --filter @bp/api build
# A self-contained copy of the api with production dependencies only.
RUN pnpm --filter @bp/api deploy --prod --legacy /out

# ── 2. Run: small image, non-root user ──
FROM node:24-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||4000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Apply migrations, add any missing lenders, start the server.
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/seed.js && node dist/main.js"]
