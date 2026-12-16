#!/bin/sh
# sao-luu ngay : sao lưu một lần rồi thôi (cap-nhat.sh gọi trước khi nâng bản)
# sao-luu vong : chạy mãi, mỗi ngày sao lưu một lần lúc BACKUP_HOUR giờ (mặc định 2 giờ sáng)
set -eu
KEEP="${BACKUP_KEEP_DAYS:-14}"
HOUR="${BACKUP_HOUR:-2}"
DIR=/backups

mot_lan() {
  t=$(date +%Y-%m-%d_%H%M%S)
  pg_dump -Fc -f "$DIR/nongdan-$t.dump.tmp"
  mv "$DIR/nongdan-$t.dump.tmp" "$DIR/nongdan-$t.dump"
  tar -C /data -czf "$DIR/anh-$t.tar.gz.tmp" photos
  mv "$DIR/anh-$t.tar.gz.tmp" "$DIR/anh-$t.tar.gz"
  find "$DIR" -maxdepth 1 \( -name 'nongdan-*.dump' -o -name 'anh-*.tar.gz' \) -mtime +"$KEEP" -delete
  rm -f "$DIR"/*.tmp
  echo "Đã sao lưu: nongdan-$t.dump, anh-$t.tar.gz"
}

case "${1:-vong}" in
  ngay) mot_lan ;;
  vong)
    echo "Sao lưu mỗi ngày lúc ${HOUR} giờ, giữ ${KEEP} ngày, vào thư mục backups/"
    while true; do
      if [ "$(date +%H)" -eq "$HOUR" ] && ! ls "$DIR"/nongdan-"$(date +%Y-%m-%d)"_*.dump >/dev/null 2>&1; then
        mot_lan || echo "Sao lưu lỗi, thử lại sau 5 phút"
      fi
      sleep 300
    done ;;
  *) echo "Dùng: sao-luu ngay | sao-luu vong"; exit 1 ;;
esac
