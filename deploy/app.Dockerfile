# App del cobrador para el navegador (Expo web), servida en /app
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY apps/mobile/package.json apps/mobile/
RUN pnpm install --frozen-lockfile --filter @cobros/mobile
COPY apps/mobile apps/mobile
WORKDIR /app/apps/mobile
ENV EXPO_PUBLIC_API_URL=/api EXPO_OFFLINE=1 CI=1 NODE_OPTIONS=--max-old-space-size=1024
RUN npx expo export --platform web --output-dir /salida

FROM nginx:1.27-alpine
COPY --from=build /salida /usr/share/nginx/html/app
COPY deploy/app-nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
