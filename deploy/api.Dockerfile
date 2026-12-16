# Imagen de la API. También corre migraciones y semillas (pnpm db:migrate / db:seed).
FROM node:22-alpine
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @cobros/api --filter @cobros/db
COPY packages/db packages/db
COPY apps/api apps/api
RUN pnpm --filter @cobros/api build
ENV NODE_ENV=production TZ=America/Bogota
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
