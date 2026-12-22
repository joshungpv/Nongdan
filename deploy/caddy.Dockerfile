# Caddy: HTTPS tự động, phục vụ app (file tĩnh, chép vào ảnh lúc dựng) và chuyển /api tới máy chủ.
FROM caddy:2-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY index.html app.css manifest.webmanifest sw.js /srv/app/
COPY icons /srv/app/icons
COPY fonts /srv/app/fonts
COPY js /srv/app/js
COPY apps-script /srv/app/apps-script
