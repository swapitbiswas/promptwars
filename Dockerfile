# Build the Svelte front end, then ship only the zero-dependency engine + static files
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY web ./web
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY engine ./engine
COPY --from=build /app/web/dist ./web/dist
# Cloud Run injects PORT; the engine reads it (default 8092)
EXPOSE 8092
USER node
CMD ["node", "engine/server.mjs"]
