# syntax=docker/dockerfile:1
# Máy chủ Nongdan (api). docker compose dựng ảnh này từ thư mục server/.
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# Mạng có chứng chỉ riêng (mạng công ty) thì đưa chứng chỉ vào bằng secret npm_ca; không có thì bỏ qua
RUN --mount=type=secret,id=npm_ca,required=false \
  if [ -s /run/secrets/npm_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/npm_ca; fi; \
  npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY migrations ./migrations
COPY cli.js ./
RUN mkdir -p /data/photos && chown node:node /data/photos
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=6 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "src/index.js"]
