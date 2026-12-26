# Build from the repository root: docker build --file apps/web/Dockerfile .
FROM node:24.24.0-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202 AS build
ENV CI=1 NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@12.30.1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/
RUN pnpm install --frozen-lockfile
COPY apps/web ./apps/web
RUN pnpm --filter web build

FROM node:24.24.0-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /app
COPY --from=build /repo/apps/web/.next/standalone ./
# The data cache is the only thing the server writes.
RUN install --directory --owner=node apps/web/.next/cache
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
CMD ["node", "apps/web/server.js"]
