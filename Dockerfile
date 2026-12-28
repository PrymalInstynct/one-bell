# Test and build the app, then serve it with Node alone: the server has no dependencies.
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG COMMIT=dev
ARG VERSION=dev
RUN npm test && npm run build && node --input-type=module -e 'import { writeFileSync } from "node:fs"; writeFileSync("version.json", JSON.stringify({ version: process.argv[1], commit: process.argv[2] }) + "\n");' -- "$VERSION" "$COMMIT"

FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
ARG VERSION=dev
LABEL org.opencontainers.image.title=one-bell org.opencontainers.image.version=$VERSION
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY --from=build /app/dist ./dist
COPY --from=build /app/version.json ./
RUN mkdir /data && chown node:node /data
ENV NODE_ENV=production PORT=8080 DB=/data/onebell.db
VOLUME /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
