# Building happens on the machine's own platform. The final stage only copies files, so an ARM64
# image can be made on any machine without emulation.
FROM --platform=$BUILDPLATFORM node:24.24.0-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts index.html ./
COPY public public
COPY src src
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30.6-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
