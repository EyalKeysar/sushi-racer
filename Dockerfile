# Sushi Racer – single container serving the web app, API and WebSockets (ARCH §17.2)
FROM node:22-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

FROM base AS build
COPY . .
RUN npm ci && npm run build

FROM base AS runtime
ENV NODE_ENV=production
# the whole built tree: node_modules includes tsx and the Prisma CLI used by db:deploy
COPY --from=build /app /app
# tolerate a checkout with Windows line endings
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh
# R24 – the server runs as the unprivileged `node` user. The entrypoint starts as root only to
# hand it the data and backup folders (a volume from an older image may still belong to root).
RUN mkdir -p apps/server/prisma/data apps/server/backups \
  && chown -R node:node apps/server/prisma/data apps/server/backups
EXPOSE 3000
# R24 – healthy only while the server answers and its database does (R04)
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
ENTRYPOINT ["./docker-entrypoint.sh"]
