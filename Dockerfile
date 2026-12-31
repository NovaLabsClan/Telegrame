FROM node:22-bookworm-slim

WORKDIR /app

# Dépendances nécessaires pour better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ yt-dlp ffmpeg \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

ENV NODE_ENV=production
CMD ["node", "src/index.js"]
