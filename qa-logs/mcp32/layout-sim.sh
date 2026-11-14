#!/bin/bash
# Simulates mcp-service/Dockerfile using only what Dockerfile.dockerignore lets in.
set -eo pipefail
ROOT=$(git rev-parse --show-toplevel)
NPM="npx -y npm@10.9.9"
T=$(mktemp -d); trap 'rm -rf $T' EXIT
mkdir -p $T/ctx $T/build $T/prod
cd $ROOT
tar -c --exclude=node_modules --exclude=dist --exclude=.env --exclude='*.env' --exclude='*.log' --exclude=coverage src mcp-service | tar -x -C $T/ctx
echo "context top level: $(ls $T/ctx | tr '\n' ' ')"
echo "== build stage"
cp $T/ctx/mcp-service/package.json $T/ctx/mcp-service/package-lock.json $T/build/
(cd $T/build && $NPM ci 2>&1 | tail -5)
cp -r $T/ctx/src $T/src
cp -r $T/ctx/mcp-service/. $T/build/
(cd $T/build && npm test 2>&1 | tail -8 && npm run build 2>&1 | tail -5)
echo "== prod stage"
cp $T/ctx/mcp-service/package.json $T/ctx/mcp-service/package-lock.json $T/prod/
(cd $T/prod && $NPM ci --omit=dev 2>&1 | tail -5)
cp -r $T/build/dist $T/prod/dist
echo "esbuild in prod node_modules: $(ls $T/prod/node_modules | grep -c '^esbuild$')"
cd $T/prod
PORT=18932 NODE_ENV=production node dist/server.js & P=$!
sleep 2
echo "health: $(curl -s http://127.0.0.1:18932/health)"
kill $P
