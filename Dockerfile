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
EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
