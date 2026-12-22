# Builds one frontend (storefront, admin or site) and serves it with nginx, which also forwards /api to the server.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/storefront/package.json apps/storefront/
COPY apps/admin/package.json apps/admin/
COPY apps/site/package.json apps/site/
COPY packages/shared/package.json packages/shared/
RUN npm ci
COPY . .
ARG APP=storefront
ARG VITE_ADMIN_URL=http://localhost:5174
ENV VITE_STORE_API_URL="" VITE_ADMIN_URL=${VITE_ADMIN_URL}
RUN npm run build -w @looq-store/${APP}

FROM nginx:1.27-alpine
ARG APP=storefront
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/${APP}/dist /usr/share/nginx/html
EXPOSE 80
