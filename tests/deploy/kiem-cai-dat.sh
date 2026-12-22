#!/bin/sh
# Thử cài Nongdan 2 như trên máy chủ thật, bằng đúng compose.yaml:
#   1. cài mới một lệnh, mọi phần lên đủ;  2. ghi dữ liệu;  3. dựng lại không đổi gì: không phần nào khởi động lại;
#   4. cập nhật có đổi mã máy chủ và thêm bước nâng dữ liệu: chỉ api khởi động lại, dữ liệu còn, bước nâng đã chạy;
#   5. sao lưu, xoá, khôi phục: dữ liệu về lại.
# Chạy ở thư mục gốc: sh tests/deploy/kiem-cai-dat.sh   (xoá sạch dự án compose "nongdan-thu" trước và sau)
set -eu
export COMPOSE_PROJECT_NAME=nongdan-thu
ENVF=''
dc() { docker compose --env-file "$ENVF" "$@"; }
URL=https://localhost:18443
call() { curl -sk --fail-with-body "$@"; }
THU=server/migrations/900_thu-cap-nhat.sql
BUOC=''
# Thư mục sao lưu do Docker ghi (chủ là root), nên xoá bằng một container cho chạy được cả khi không phải root
xoa_sao_luu() { [ ! -d backups-thu ] || docker run --rm -v "$(pwd):/w" --entrypoint rm postgres:17-alpine -rf /w/backups-thu || true; }
don() {
  kq=$?
  # Trên GitHub Actions: in bước hỏng thành chú thích để đọc được ngay trên PR
  [ "$kq" = 0 ] || [ -z "${GITHUB_ACTIONS:-}" ] || echo "::error title=Cài bằng Docker Compose::Hỏng ở bước: $BUOC"
  rm -f "$THU"; [ -z "$ENVF" ] || dc down -v --remove-orphans >/dev/null 2>&1 || true
  xoa_sao_luu; [ -z "$ENVF" ] || rm -f "$ENVF"
  exit "$kq"
}
trap don EXIT
chi_tiet() { docker inspect -f 'khởi động lại {{.RestartCount}} lần, ảnh {{slice .Image 7 19}}, thoát mã {{.State.ExitCode}}' "$(dc ps -q "$1")"; }
anh() { docker inspect -f '{{.Image}}' "$(dc ps -q "$1")" | cut -c8-19; }
started() { docker inspect -f '{{.State.StartedAt}}' "$(dc ps -q "$1")"; }
fail() { BUOC="$BUOC: $*"; echo "LỖI: $*"; dc logs --tail 30; exit 1; }
buoc() { BUOC=$1; echo "== $1"; }

# Số bản lấy từ server/package.json, để lên bản mới không phải sửa bài thử này
VER=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' server/package.json)
# Chờ app trả lời qua Caddy, tối đa 30 giây. Caddy không có bước "đã sẵn sàng" nên
# "up --wait" có thể xong khi Caddy vừa bật mà chưa nhận yêu cầu.
cho_san() {
  i=0
  until [ "$(call $URL/api/health 2>/dev/null)" = "{\"ok\":true,\"version\":\"$VER\"}" ]; do
    i=$((i + 1)); [ "$i" -lt 30 ] || return 1; sleep 1
  done
}

buoc "1. Cài mới"
ENVF=$(mktemp); printf 'DOMAIN=localhost\nPOSTGRES_PASSWORD=thu%s\nHTTP_PORT=18080\nHTTPS_PORT=18443\n' "$$" > "$ENVF"
dc down -v --remove-orphans >/dev/null 2>&1 || true
dc up -d --build --wait
cho_san || fail "api chưa lên"
call -o /dev/null $URL/ || fail "app chưa lên"
call -o /dev/null $URL/js/app.js || fail "thiếu file app"

buoc "2. Ghi dữ liệu"
TOKEN=$(call -X POST $URL/api/auth/signup -H 'content-type: application/json' \
  -d '{"phone":"0912000111","password":"matkhau123","name":"Thử","consent":true,"consentVer":1}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
call -X POST $URL/api/sync/push -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"schema":4,"records":[{"store":"shifts","id":"s1","data":{"id":"s1","note":"Tưới lô 1"}}]}' >/dev/null
printf '\377\330\377\340thu\377\331' | call -X PUT $URL/api/photos/anh1 -H "authorization: Bearer $TOKEN" -H 'content-type: image/jpeg' --data-binary @- >/dev/null
co_du_lieu() { call "$URL/api/sync/pull" -H "authorization: Bearer $TOKEN" | grep -q 'Tưới lô 1' && call -o /dev/null "$URL/api/photos/anh1" -H "authorization: Bearer $TOKEN"; }
co_du_lieu || fail "chưa ghi được"

buoc "3. Dựng lại khi không đổi gì"
A=$(started api); C=$(started caddy); D=$(started db)
TRUOC="api $(anh api), caddy $(anh caddy), db $(anh db)"
ANH_API=$(docker inspect -f '{{.Image}}' "$(dc ps -q api)")
docker image inspect "$ANH_API" > /tmp/anh-cu.json 2>&1 || true
# Ghi lại bước dựng nào không lấy được từ bộ nhớ đệm, để biết vì sao nếu có phần bị dựng lại
LAI=$(dc build --progress=plain 2>&1 | awk '/^#[0-9]+ \[/ { b=$1; t[b]=$0 } /^#[0-9]+ CACHED/ { c[$1]=1 }
  END { for (b in t) if (!(b in c) && t[b] !~ /internal|FROM|load|exporting|resolving provenance/) print t[b] }' | cut -c1-120 | tr '\n' ';')
[ -z "$LAI" ] || [ -z "${GITHUB_ACTIONS:-}" ] || echo "::warning title=Dựng lại::$LAI"
dc up -d --build --wait
for s in api:$A caddy:$C db:$D; do
  ten=${s%%:*}
  if [ "$ten" = api ] && [ "${s#*:}" != "$(started api)" ] && [ -n "${GITHUB_ACTIONS:-}" ]; then
    MOI=$(docker inspect -f '{{.Image}}' "$(dc ps -q api)")
    docker image inspect "$MOI" > /tmp/anh-moi.json 2>&1 || true
    echo "::warning title=Ảnh api khác::$(diff /tmp/anh-cu.json /tmp/anh-moi.json | grep -v RepoTags | head -60 | tr '\n' ' ' | cut -c1-3000)"
    docker version --format 'docker {{.Server.Version}}' | sed 's/^/::warning title=Docker::/'
    docker info -f '{{.Driver}} {{.DriverStatus}}' | sed 's/^/::warning title=Kho ảnh::/'
    docker compose version | sed 's/^/::warning title=Compose::/'
  fi
  [ "${s#*:}" = "$(started "$ten")" ] || fail "$ten bị khởi động lại dù không đổi mã ($(chi_tiet "$ten"); ảnh trước: $TRUOC; dựng lại: ${LAI:-không})"
done

buoc "4. Cập nhật: đổi mã máy chủ, thêm bước nâng dữ liệu"
echo "CREATE TABLE thu_cap_nhat (x int);" > "$THU"
dc up -d --build --wait
[ "$C" = "$(started caddy)" ] || fail "caddy bị khởi động lại ($(chi_tiet caddy))"
[ "$D" = "$(started db)" ] || fail "db bị khởi động lại ($(chi_tiet db))"
[ "$A" != "$(started api)" ] || fail "api chưa khởi động lại"
cho_san || fail "api chưa lên lại sau khi cập nhật"
dc logs api | grep -q 'Đã nâng dữ liệu: 900_thu-cap-nhat.sql' || fail "bước nâng dữ liệu chưa chạy"
co_du_lieu || fail "mất dữ liệu sau khi cập nhật"

buoc "5. Sao lưu, xoá, khôi phục"
dc run --rm -v "$(pwd)/backups-thu:/backups" backup ngay
DUMP=$(ls backups-thu/nongdan-*.dump | tail -1); ANH=$(ls backups-thu/anh-*.tar.gz | tail -1)
call -X POST $URL/api/account/delete -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' -d '{"password":"matkhau123","confirm":"XOA"}' >/dev/null
co_du_lieu && fail "xoá tài khoản chưa xoá"
dc stop api caddy
dc exec -T db pg_restore -U nongdan -d nongdan --clean --if-exists --no-owner < "$DUMP"
dc run --rm --no-deps -T -v "$(pwd)/$ANH:/tmp/anh.tar.gz:ro" --entrypoint sh api -c 'rm -rf /data/photos/* && tar -C /data -xzf /tmp/anh.tar.gz'
dc up -d --wait
cho_san || fail "api chưa lên lại sau khi khôi phục"
co_du_lieu || fail "khôi phục chưa đủ"

echo "== Tất cả đều qua"
