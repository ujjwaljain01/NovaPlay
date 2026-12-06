FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node src ./src
RUN mkdir -p public/temp && chown -R node:node public

USER node

EXPOSE 5000

CMD ["node", "src/index.js"]
