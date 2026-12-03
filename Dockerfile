FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY client/package.json client/package-lock.json ./client/
RUN npm ci --ignore-scripts && npm install --prefix client

COPY . .
# Ensure UI + migrations; Balatro offline pack ships from data/balatro if present
RUN npm run build --prefix client \
  && node -e "require('fs').accessSync('public/index.html')" \
  && node scripts/migrate.mjs

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["npm", "start"]
