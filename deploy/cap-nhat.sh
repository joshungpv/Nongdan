#!/bin/sh
# Cập nhật Nongdan lên bản mới nhất: sao lưu trước, lấy mã mới, chỉ dựng lại và khởi động lại phần có thay đổi.
# Chạy ở thư mục Nongdan trên máy chủ: ./deploy/cap-nhat.sh
set -eu
cd "$(dirname "$0")/.."
echo "1/4 Sao lưu trước khi cập nhật"
docker compose run --rm backup ngay
echo "2/4 Lấy mã mới"
git pull --ff-only
echo "3/4 Dựng lại phần có thay đổi (dữ liệu giữ nguyên, máy chủ tự nâng dữ liệu khi khởi động)"
docker compose up -d --build --remove-orphans --wait
echo "4/4 Dọn ảnh cũ"
docker image prune -f >/dev/null
docker compose ps
echo "Xong. Bản đang chạy: $(docker compose exec -T api node -e "import('./src/config.js').then(m => console.log(m.config.version))")"
