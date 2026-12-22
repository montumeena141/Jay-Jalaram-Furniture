FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown node:node /app/data
COPY server.mjs ./
COPY lib ./lib
COPY public ./public
USER node
ENV HOST=0.0.0.0 PORT=3000 DATABASE_FILE=/app/data/business.sqlite
EXPOSE 3000
CMD ["node","server.mjs"]
