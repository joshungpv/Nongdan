# Sao lưu: mỗi đêm pg_dump cơ sở dữ liệu và nén thư mục ảnh vào backups/, giữ BACKUP_KEEP_DAYS ngày.
FROM postgres:17-alpine
COPY deploy/sao-luu.sh /usr/local/bin/sao-luu
RUN chmod +x /usr/local/bin/sao-luu
ENTRYPOINT ["sao-luu"]
CMD ["vong"]
