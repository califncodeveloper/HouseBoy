# House Boy API (monorepo root as build context)
FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api
RUN pnpm install --frozen-lockfile --filter @house-boy/api...
RUN pnpm --filter @house-boy/shared run build \
 && pnpm --filter @house-boy/api exec prisma generate \
 && pnpm --filter @house-boy/api run build
ENV NODE_ENV=production
WORKDIR /app/apps/api
EXPOSE 4000
CMD ["node", "dist/server.js"]
