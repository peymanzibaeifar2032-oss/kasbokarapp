FROM node:22-slim
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV NPM_CONFIG_REGISTRY=$NPM_REGISTRY
ENV NODE_ENV=production
ENV PORT=4100
COPY package.json package-lock.json ./
RUN sed -i "s#https://registry.npmjs.org#${NPM_REGISTRY}#g" package-lock.json \
  && npm ci --omit=dev && npm cache clean --force
COPY compiled/server ./dist/server
COPY compiled/shared ./dist/shared
COPY compiled/web ./dist/web
COPY db/migrations ./db/migrations
RUN mkdir -p /app/.storage/media
EXPOSE 4100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4100/inkcare/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/server/index.js"]
