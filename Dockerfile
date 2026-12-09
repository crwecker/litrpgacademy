# syntax=docker/dockerfile:1
# LitRPG Academy as one Node server (Next.js standalone output), for Fly.io.
# The build prerenders pages from the database, so DATABASE_URL is passed as a build secret:
#   fly deploy --build-secret DATABASE_URL="$DATABASE_URL"
#   docker build --secret id=DATABASE_URL,env=DATABASE_URL .

FROM node:24-slim AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --include=dev

FROM node:24-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    UNOPTIMIZED_COVERS=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN --mount=type=secret,id=DATABASE_URL,required=true \
    DATABASE_URL="$(cat /run/secrets/DATABASE_URL)" npm run build

FROM node:24-slim AS run
WORKDIR /app
# NODE_OPTIONS: Node sized its heap at ~230 MB on the 512 MB machine and crashed there under load.
# 320 MB leaves room for the rest of the process, with fly.toml's swap as the cushion.
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    UNOPTIMIZED_COVERS=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NODE_OPTIONS=--max-old-space-size=320
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
# Admission control (400s, per-IP and overload 429s, /search logging) in front of Next; see the file.
COPY --chown=node:node fly/guard.cjs ./guard.cjs
USER node
EXPOSE 3000
CMD ["node", "-r", "./guard.cjs", "server.js"]
