FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg fonts-dejavu-core ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/worker
COPY worker/package.json worker/package-lock.json ./
RUN npm ci --omit=dev --fetch-retries=5 --fetch-timeout=120000
COPY worker/index.mjs ./index.mjs

ENV NODE_ENV=production
CMD ["node", "index.mjs"]
