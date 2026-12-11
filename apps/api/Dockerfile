# Build context: folder utama repo (docker compose), supaya packages/shared ikut terbawa.
# Versi Node sama dengan .nvmrc dan GitHub Actions.
FROM node:26-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/

FROM base AS build
RUN npm ci -w @app-todo/api --include-workspace-root
COPY apps/api apps/api
COPY packages/shared packages/shared
# prisma generate tidak terhubung ke database; URL ini hanya pengisi.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm run build -w @app-todo/api

FROM base AS prod-deps
RUN npm ci --omit=dev -w @app-todo/api --include-workspace-root && mkdir -p apps/api/node_modules

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules
COPY package.json ./
COPY apps/api/package.json apps/api/prisma.config.ts apps/api/
COPY apps/api/prisma apps/api/prisma
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3000
# Tunggu db siap (depends_on), jalankan migrasi, lalu mulai API.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/main.js"]
