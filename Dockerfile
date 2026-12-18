# syntax=docker/dockerfile:1.7
#
# Production image for Render (and any Docker host): ONE service that runs the API and serves the website.
#   docker build -t dhaanam .
#   docker run --env-file .env -p 5000:5000 dhaanam
#
# Why one service: the website and the API share an address, so the login cookie stays same-site (works in Safari
# and every browser) and there is nothing to proxy. The separate server/ and client/ Dockerfiles and
# docker-compose.yml remain for the nginx-based self-hosted stack.

# ---- website ----------------------------------------------------------------
FROM node:22-alpine AS client-build
WORKDIR /client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
# Only a non-secret, relative path is baked in. Never pass secrets as build args.
ENV VITE_API_BASE_URL=/api/v1
RUN npm run build

# ---- API build --------------------------------------------------------------
FROM node:22-alpine AS server-build
WORKDIR /server
COPY server/package.json server/package-lock.json ./
RUN npm ci
COPY server/tsconfig.json server/tsconfig.build.json ./
COPY server/src ./src
RUN npm run build

# ---- API production dependencies only ---------------------------------------
FROM node:22-alpine AS prod-deps
WORKDIR /server
ENV NODE_ENV=production
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- runtime ----------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production SERVE_CLIENT=true CLIENT_DIST=/app/public
COPY --from=prod-deps --chown=node:node /server/node_modules ./node_modules
COPY --from=server-build --chown=node:node /server/dist ./dist
COPY --chown=node:node server/package.json ./
COPY --from=client-build --chown=node:node /client/dist ./public
# Unprivileged user; no secrets are baked into the image. Render sets PORT (10000 by default).
USER node
EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||10000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# server.ts shuts down gracefully on SIGTERM (Render sends it on every deploy).
CMD ["node", "dist/server.js"]
