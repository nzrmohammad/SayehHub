# Multi-stage build for standalone User & Admin Mini Apps
FROM node:22-alpine AS build
RUN corepack enable && corepack prepare pnpm@10.0.0 --activate
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/webapp/package.json apps/webapp/
RUN pnpm install --frozen-lockfile
COPY packages/shared packages/shared
COPY apps/webapp apps/webapp
RUN pnpm --filter @sayeh/shared build
RUN pnpm --filter @sayeh/webapp build

FROM caddy:2-alpine AS runner
COPY --from=build /app/apps/webapp/dist /srv/webapp
EXPOSE 80
