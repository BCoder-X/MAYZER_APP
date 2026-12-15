FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
RUN mkdir -p uploads/documentos && chown -R node:node /app
USER node
EXPOSE 3001
# arranque.js ejecuta primero la inicialización idempotente (catálogos y superadministrador inicial) y luego la app.
CMD ["node", "src/scripts/arranque.js"]
