# po-mcp: Streamable HTTP MCP server for Indiana protection order petition checks.
# Build context is the repository root, because the service reuses src/domain, src/form and src/redact.
# Non-root user 10003:10003. No secrets are needed or baked in: all settings come from the environment.
FROM node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202 AS build
WORKDIR /app
COPY mcp-service/package.json mcp-service/package-lock.json ./
RUN npm ci
COPY src /src
COPY mcp-service /app
RUN MCP_SKIP_PERF_TEST=1 npm test && npm run build

FROM node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202
RUN adduser -u 10003 -D -s /sbin/nologin pomcp
WORKDIR /app
COPY mcp-service/package.json mcp-service/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER 10003:10003
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "dist/server.js"]
