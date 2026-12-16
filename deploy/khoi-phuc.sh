#!/bin/sh
# Khôi phục từ bản sao lưu: ./deploy/khoi-phuc.sh backups/nongdan-NGAY.dump [backups/anh-NGAY.tar.gz]
# Thay toàn bộ dữ liệu đang có bằng bản sao lưu. Chỉ chạy khi chắc chắn.
set -eu
cd "$(dirname "$0")/.."
DUMP="${1:?Cần đường dẫn file .dump trong backups/}"
ANH="${2:-}"
[ -f "$DUMP" ] || { echo "Không thấy $DUMP"; exit 1; }
printf 'Thay toàn bộ dữ liệu bằng %s? Gõ CO để tiếp tục: ' "$DUMP"
read -r tl
[ "$tl" = "CO" ] || { echo "Đã thôi."; exit 1; }
docker compose stop api caddy
docker compose exec -T db pg_restore -U nongdan -d nongdan --clean --if-exists --no-owner < "$DUMP"
if [ -n "$ANH" ]; then
  docker compose run --rm --no-deps -T -v "$(pwd)/$ANH:/tmp/anh.tar.gz:ro" --entrypoint sh api -c 'rm -rf /data/photos/* && tar -C /data -xzf /tmp/anh.tar.gz'
fi
docker compose up -d --wait
echo "Đã khôi phục."
