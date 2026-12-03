# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY packages/domain/package.json packages/domain/
COPY packages/i18n/package.json packages/i18n/
COPY packages/ui/package.json packages/ui/
COPY packages/api-client/package.json packages/api-client/
COPY services/ffmpeg/package.json services/ffmpeg/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile

FROM deps AS runtime
COPY . .
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@loopd/worker", "start"]
