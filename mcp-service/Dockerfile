# po-mcp: Streamable HTTP MCP server for Indiana protection order petition checks.
# Non-root user 10003:10003.
FROM node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202 AS build
WORKDIR /app
COPY mcp-service/package.json mcp-service/package-lock.json ./
RUN npm install
COPY src /src
COPY mcp-service /app
RUN npm test && npm run build

FROM node:22-alpine@sha256:0e1754758c2df4cfa3e68d59e2e1b7374bb7fd9ea6328eaaacf15cc934af8202
RUN adduser -u 10003 -D -s /sbin/nologin pomcp
WORKDIR /app
COPY mcp-service/package.json mcp-service/package-lock.json ./
RUN npm install --omit=dev
COPY --from=build /app/dist ./dist
USER 10003:10003
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["node", "dist/server.js"]

