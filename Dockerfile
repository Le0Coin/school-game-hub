FROM node:22-bookworm-slim

WORKDIR /app

# Install deps (root + client via postinstall)
COPY package.json package-lock.json ./
COPY client/package.json client/package-lock.json ./client/
RUN npm ci

COPY . .
RUN npm run build

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["npm", "start"]
