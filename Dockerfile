# Court Document Validator: static site, non-root nginx.
FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache poppler-utils
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm test && npm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
USER nginx
