# The academy app: docker build -t academy . && docker run -p 8775:8775 -v academy:/data -e BASE_URL=https://academy.example.com academy
FROM node:26-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY site site
COPY landing landing
COPY academy academy
RUN node academy/build.mjs

FROM node:26-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8775 DATA_DIR=/data
WORKDIR /app
COPY package.json ./
COPY academy/core academy/core
COPY academy/server academy/server
COPY --from=build /app/academy/dist academy/dist
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8775
HEALTHCHECK --interval=30s --timeout=3s CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/healthz`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "academy/server/index.mjs"]
