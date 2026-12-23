# Nongdan 2.0.0: thiết kế

Bản nháp để chủ dự án xem trước khi làm. Chỗ nào chưa hợp thì sửa ngay trong PR này.

## Mục tiêu

- Có **tài khoản đăng nhập** để sổ vườn nằm trên máy chủ: mất điện thoại không mất dữ liệu, mở được trên máy khác, hai người trong nhà cùng ghi một vườn (để sau, xem cuối trang).
- Cài lên một máy chủ đám mây (VPS) bằng **Docker Compose**, một lệnh là chạy.
- Giữ nguyên điều bà con đang quen: app mở được khi **không có mạng**, ghi xong là lưu trên máy ngay, có mạng thì tự đồng bộ.

Không làm trong 2.0.0: trả phí, gửi tin nhắn SMS, ứng dụng trên kho ứng dụng, nhóm trên máy chủ (để 2.x).

## Những điều đã chọn (đổi được)

| Việc | Chọn | Vì sao |
|---|---|---|
| Cách app chạy | Vẫn là trang web PWA, dữ liệu vẫn nằm trong IndexedDB trên máy; máy chủ là nơi đồng bộ | Vườn hay yếu sóng. Không có mạng vẫn ghi được |
| Tài khoản | **Không bắt buộc**. Không đăng nhập thì dùng như 1.x | Ai đang dùng 1.x không bị ép đổi |
| Máy chủ | Node 22 (cùng JavaScript với app) + PostgreSQL 17 | Một ngôn ngữ cho cả dự án; Postgres bền, sao lưu dễ |
| Đăng nhập | Số điện thoại + mật khẩu; lấy lại mật khẩu bằng **mã khôi phục** in ra lúc tạo tài khoản, hoặc người quản trị máy chủ đặt lại | Gửi mã qua SMS tốn tiền mỗi tin |
| Ảnh | Lưu trên máy chủ (thư mục riêng), tải lên khi có mạng | Mất máy vẫn còn ảnh hoá đơn, nhãn thuốc |
| Cài đặt | `docker compose up -d` với 4 phần: `caddy`, `api`, `db`, `backup` | Caddy tự lấy chứng chỉ HTTPS miễn phí |
| GitHub Pages | Vẫn chạy như 1.x, không có nút đăng nhập | Bản dùng thử không cần máy chủ |
| Google Sheets | Vẫn giữ | Ai không có máy chủ vẫn sao lưu được |

## Sơ đồ

```
Điện thoại (PWA)                         VPS: docker compose
┌──────────────────────┐   HTTPS   ┌─────────────────────────────────────────┐
│ js/*  IndexedDB      │──────────▶│ caddy :443                              │
│ js/cloud.js (mới):   │           │   /          → file tĩnh của app (web/) │
│   đăng nhập, đẩy,    │           │   /api/*     → api:3000                 │
│   kéo, gửi ảnh       │           │ api (server/, Node 22)  ── db (Postgres)│
└──────────────────────┘           │   ảnh: volume /data/photos              │
                                   │ backup: pg_dump mỗi đêm, giữ 14 bản     │
                                   └─────────────────────────────────────────┘
```

- App và API **cùng một địa chỉ** (vd `https://nongdan.ten-mien.vn` và `…/api`), nên không cần CORS hay cookie bên thứ ba.
- Mới trong repo: `compose.yaml` và `.env.example` ở thư mục gốc, `server/` (API, có `Dockerfile`, test riêng), `deploy/` (`Caddyfile`, ảnh Caddy và sao lưu, `cap-nhat.sh`, `khoi-phuc.sh`), `docs/CAI-MAY-CHU.md` (hướng dẫn cài).
- App vẫn không có bước build. Lúc dựng, ảnh Caddy chép các file của app (`index.html`, `app.css`, `js/`, `icons/`…), không chép `server/`, `tests/`, `docs/`.

## Dữ liệu trên máy chủ

Không tách thành từng bảng như `shifts`, `items`… mà lưu **nguyên bản ghi của app** dạng JSON. Nhờ vậy app thêm trường mới không phải sửa máy chủ, và mọi phép tính (tồn kho, nợ, lời lỗ) vẫn làm trên máy như 1.x.

```sql
users      (id uuid, phone text unique, name text, pass_hash text, recovery_hash text,
            consent_at timestamptz, consent_ver int, created_at, deleted_at)
sessions   (token_hash text primary key, user_id, device text, created_at, last_used_at)
gardens    (id uuid, owner_id uuid, name text, created_at)           -- 2.0.0: mỗi người một vườn
records    (garden_id, store text, id text, data jsonb, rev bigint, deleted boolean,
            updated_at timestamptz, updated_by uuid,
            replaced_rev bigint,                                   -- số bản của máy khác mà bản này vừa thay (trống nếu không thay)
            primary key (garden_id, store, id))
history    (garden_id, store, id, data jsonb, rev, replaced_at)     -- bản bị ghi đè, giữ 30 ngày
photos     (garden_id, id text, sha256 text, size int, mime text, created_at, deleted boolean)
garden_rev (garden_id primary key, rev bigint)                       -- số tăng dần mỗi lần ghi
audit      (at, user_id, action text, ip_prefix text)                -- đăng nhập, đổi mật khẩu, xoá, xuất
```

- `store` là tên bảng của app (`shifts`, `moves`, `purchases`… đúng danh sách `DATA` trong `js/store.js`). Bảng `meta` chỉ đồng bộ phần chung của vườn (tên vườn, vị trí đã làm tròn, cây chính), không đồng bộ phần riêng của máy (đường dẫn và mã bí mật Sheets, cài đặt nhóm).
- Ảnh nằm ở `/data/photos/<garden>/<id>`, đã thu nhỏ và bỏ thông tin vị trí trên máy trước khi gửi. Mỗi ảnh tối đa 2 MB.
- `ip_prefix` chỉ giữ 3 số đầu của địa chỉ IP, đủ để thấy đăng nhập lạ, không giữ cả địa chỉ.

## Đồng bộ

Mỗi bản ghi trên máy thêm hai trường app tự quản: `_rev` (số bản trên máy chủ lúc kéo về) và `_dirty` (đã sửa, chưa gửi). Xoá thì để lại dấu xoá cho tới khi máy chủ nhận.

1. **Đẩy** `POST /api/sync/push`: gửi các bản ghi `_dirty` theo gói tối đa 500 bản, mỗi bản kèm `_rev` cũ.
2. Máy chủ nhận từng bản:
   - `_rev` cũ khớp bản đang có: ghi, tăng `rev`.
   - Không khớp (máy khác đã sửa trước): **bản gửi sau thắng**, bản cũ trên máy chủ cất vào `history` 30 ngày để lấy lại được. Trả về danh sách bản bị đè để app báo "Có 1 ca làm vừa được sửa trên máy khác, đã lấy bản mới nhất". Bản mới ghi kèm `replaced_rev` là số bản cũ vừa bị thay.
3. **Kéo** `GET /api/sync/pull?since=<rev>`: lấy mọi bản ghi có `rev` lớn hơn, kể cả dấu xoá, ghi vào IndexedDB (không ghi đè bản còn `_dirty` trên máy; bản đó sẽ đẩy ở lượt sau). Bản kéo về có `replacedRev` trùng `_rev` máy đang giữ nghĩa là bản của máy này (máy gửi trước) vừa bị máy khác thay: app báo và cho lấy lại từ `history`.
4. Ảnh: sau khi đẩy xong, gửi các ảnh chưa có trên máy chủ (`PUT /api/photos/:id`, kiểm `sha256`). Mở ảnh mà máy chưa có thì tải về khi có mạng.

Khi nào chạy: lúc mở app, sau mỗi lần ghi (chờ 5 giây cho gom), khi máy có mạng trở lại, và nút **Đồng bộ ngay**. Không có mạng thì giữ hàng chờ, không báo lỗi.

Vì sao "bản sau thắng" là đủ: mỗi bản ghi là một việc nhỏ (một ca làm, một lần nhập hàng, một lần trả tiền). Tồn kho, nợ, lời lỗ được **cộng lại từ các bản ghi**, không phải một con số lưu sẵn, nên hai máy cùng thêm ca làm thì cả hai ca đều còn, không mất số. Chỉ khi hai máy sửa **cùng một** ca làm thì bản sửa sau thắng, bản trước vẫn lấy lại được.

Lần đầu đăng nhập trên máy đã có dữ liệu: app hỏi "Đưa sổ vườn trên máy này lên tài khoản?" (vườn trên tài khoản còn trống) hoặc "Tài khoản đã có sổ vườn. Thay sổ trên máy này bằng sổ trên tài khoản?" (trước khi thay, app tự tải một file sao lưu về máy).

Phiên bản dữ liệu (`SCHEMA` trong `js/migrate.js`) vẫn nâng trên máy. Máy chủ ghi `schema` của vườn; máy có `SCHEMA` cũ hơn thì chỉ kéo, không đẩy, và nhắc tải lại app.

## Đăng nhập và an toàn

- Mật khẩu: tối thiểu 8 ký tự, băm bằng `scrypt` có sẵn trong Node (không cần thư viện ngoài). Không bao giờ ghi mật khẩu vào nhật ký.
- Mã khôi phục: 12 chữ, hiện **một lần** lúc tạo tài khoản, app nhắc chép ra giấy hoặc chụp lại. Máy chủ chỉ giữ bản băm.
- Phiên: chuỗi ngẫu nhiên 32 byte, máy giữ trong IndexedDB và gửi trong `Authorization: Bearer`. Máy chủ chỉ giữ bản băm. Phiên hết hạn sau 180 ngày không dùng. Trang Tài khoản liệt kê các máy đang đăng nhập và cho thoát từng máy.
- Chặn đoán mật khẩu: sai 5 lần thì khoá số điện thoại đó 15 phút; mỗi địa chỉ IP tối đa 20 lần đăng nhập mỗi giờ.
- Người quản trị máy chủ đặt lại mật khẩu bằng lệnh `docker compose exec api node cli.js dat-lai-mat-khau 09xxxxxxxx`, in ra mật khẩu tạm. Không có trang quản trị trên web ở 2.0.0.
- `ALLOW_SIGNUP` trong `.env`: tắt thì chỉ người quản trị tạo được tài khoản (`cli.js tao-tai-khoan`), để máy chủ không bị người lạ đăng ký.
- Máy chủ trả lỗi bằng chữ dễ hiểu; không lộ chi tiết lỗi nội bộ.

## Cài lên máy chủ

`.env.example`:

```
DOMAIN=nongdan.vi-du.vn         # tên miền đã trỏ về VPS
POSTGRES_PASSWORD=              # điền chuỗi dài ngẫu nhiên
ALLOW_SIGNUP=true
BACKUP_KEEP_DAYS=14
```

**Cài lần đầu**: chép `.env.example` thành `.env`, điền 2 dòng, rồi một lệnh:

```
docker compose up -d --build
```

Mọi thứ tự lên, không phải gõ lệnh SQL nào:
- `db` tự tạo cơ sở dữ liệu lần đầu; `api` chờ `db` sẵn sàng (healthcheck) mới chạy.
- `api` tự chạy các bước nâng cấu trúc dữ liệu (`server/migrations/001_….sql`, `002_….sql`…) mỗi lần khởi động: bước nào đã chạy thì bỏ qua (ghi trong bảng `schema_migrations`), mỗi bước chạy trong một giao dịch, có khoá để hai `api` không chạy cùng lúc. Bước lỗi thì `api` dừng và báo rõ, dữ liệu cũ không bị đụng.
- `caddy` tự lấy chứng chỉ HTTPS cho `DOMAIN`. File tĩnh của app được chép vào ảnh `caddy` lúc dựng.

**Cập nhật bản mới**: một lệnh `./deploy/cap-nhat.sh`, gồm:

```
docker compose run --rm backup ngay    # sao lưu trước khi nâng
git pull --ff-only
docker compose up -d --build --wait    # chỉ dựng lại và khởi động lại phần có thay đổi
docker image prune -f                  # dọn ảnh cũ
```

- Docker dùng lại phần đã dựng, nên chỉ phần nào đổi code mới dựng lại và khởi động lại: đổi app thì chỉ `caddy`, đổi máy chủ thì chỉ `api`, `db` giữ nguyên.
- Dữ liệu nằm trong các ổ có tên (`db-data`, `photos`, `caddy-data`) nên còn nguyên qua mọi lần cập nhật. Hướng dẫn ghi rõ **không** dùng `docker compose down -v` (lệnh này xoá dữ liệu).
- `api` mới tự chạy các bước nâng dữ liệu còn thiếu khi khởi động. Chỉ nâng tiến, không có bước lùi; muốn quay lại bản cũ thì khôi phục bản sao lưu vừa làm.
- Ảnh Postgres ghi cố định bản lớn (`postgres:17-alpine`), không tự lên bản lớn mới.

`docs/CAI-MAY-CHU.md` sẽ có từng bước: thuê VPS (Ubuntu, 1 CPU, 1 GB RAM là đủ cho vài trăm hộ), trỏ tên miền, cài Docker, `git clone`, chép `.env`, `docker compose up -d`, kiểm tra, cập nhật bản mới (`git pull && docker compose up -d --build`), sao lưu ra ngoài máy, khôi phục từ bản sao lưu.

Sao lưu: phần `backup` chạy `pg_dump` mỗi đêm vào `backups/`, giữ 14 ngày, kèm thư mục ảnh. Hướng dẫn nhắc chép các bản này ra ngoài VPS (ổ khác hoặc máy nhà), vì VPS hỏng là mất cả hai.

Chủ dự án tự thuê VPS và tên miền. Code không gọi tới dịch vụ trả phí nào.

## Bà con thấy gì khác

- Mở app từ địa chỉ máy chủ: màn chào có thêm **Đăng nhập** và **Tạo tài khoản**, bên cạnh **Dùng không cần tài khoản** như 1.x.
- Cài đặt có mục **Tài khoản**: tên, số điện thoại, đổi mật khẩu, các máy đang đăng nhập, **Tải toàn bộ dữ liệu**, **Xoá tài khoản**.
- Trên Hôm nay, dòng nhỏ cho biết lần đồng bộ gần nhất, hoặc "Chưa gửi được 3 mục, sẽ gửi khi có mạng".
- Ảnh hiện trên mọi máy đã đăng nhập.
- Bản trên GitHub Pages giữ nguyên như 1.x.

## Nghị định 356/2025 về dữ liệu cá nhân

Từ 2.0.0, dữ liệu cá nhân **nằm trên máy chủ** do chủ dự án (hoặc hợp tác xã) quản lý, nên những điểm trong bản rà soát trước (`ra-soat-nghi-dinh-356.md`) phải làm lại. Đây là gợi ý kỹ thuật, không phải ý kiến pháp lý.

1. **Ai chịu trách nhiệm**: người chạy máy chủ là bên kiểm soát dữ liệu. Trang Dữ liệu của bạn ghi rõ tên, cách liên hệ (đặt trong `.env`: `DATA_CONTACT`), không để trống.
2. **Đồng ý khi tạo tài khoản**: ô **Tôi đồng ý** không đánh sẵn, kèm bản tóm tắt bằng lời thường: lưu gì (số điện thoại, tên, sổ vườn gồm tên và số điện thoại người làm, đại lý, người mua, nợ, ảnh), lưu ở đâu (tên nhà cung cấp VPS và nước đặt máy, điền trong `.env`), giữ bao lâu, ai xem được. Máy chủ ghi `consent_at`, `consent_ver`; đổi lời đồng ý thì hỏi lại lúc đăng nhập.
3. **Dữ liệu của người khác** (người làm thuê, đại lý, người mua): nhắc chỉ ghi khi cần cho việc trả công, trả nợ, như 1.x.
4. **Tải dữ liệu**: nút Tải toàn bộ dữ liệu trả về file `.json` như sao lưu 1.x và ảnh dạng `.zip`. Ghi vào `audit`.
5. **Xoá tài khoản**: xoá ngay tài khoản, vườn, mọi bản ghi, `history`, ảnh và phiên đăng nhập. Bản sao lưu đêm tự hết sau 14 ngày; trang nói rõ điều này. Dữ liệu trên điện thoại vẫn còn cho tới khi người dùng xoá trên máy.
6. **Bảo vệ**: HTTPS bắt buộc, mật khẩu và mã phiên chỉ giữ bản băm, cơ sở dữ liệu không mở ra Internet (chỉ `api` nói chuyện với `db`), nhật ký không ghi nội dung sổ vườn.
7. **Khi bị lộ dữ liệu**: hướng dẫn cài có mục ngắn: việc cần làm và thời hạn báo cơ quan chức năng theo Nghị định (kiểm lại số giờ trong văn bản trước khi phát hành).
8. **Để ý**: đặt VPS ở **nước ngoài** có thể phải làm hồ sơ chuyển dữ liệu ra nước ngoài; máy chủ có nhiều hộ có thể phải làm hồ sơ đánh giá tác động xử lý dữ liệu. Nên hỏi người hiểu luật trước khi mời bà con dùng thật. VPS đặt tại Việt Nam thì bớt được việc thứ nhất.

## Chạy thử

- **Test máy chủ** (`server/tests/`, `node --test`): chạy với Postgres thật. Trên CI, GitHub Actions dựng Postgres bên cạnh; trên máy làm việc, dùng chính `compose.yaml`.
- **Chạy cả hệ thống như thật**: mỗi PR từ số 2 trở đi, máy làm việc của Claude chạy `docker compose up -d --build` với đúng file Compose sẽ dùng trên VPS (tên miền tạm `localhost`, Caddy tự cấp chứng chỉ thử), rồi kiểm:
  - Playwright trên màn iPhone và Android: tạo tài khoản, đăng nhập, ghi ca làm, đồng bộ; tắt mạng ghi tiếp, bật mạng thì tự gửi; hai máy cùng sửa một ca; xoá tài khoản.
  - Khởi động lại `db` và `api`: dữ liệu còn nguyên; chạy sao lưu rồi khôi phục vào máy trống.
  - **Cài mới**: xoá sạch rồi `docker compose up -d --build` một lệnh, kiểm mọi phần lên đủ.
  - **Cập nhật trên dữ liệu có sẵn**: dựng bản của PR trước, ghi dữ liệu, rồi chạy `cap-nhat.sh` lên bản mới: kiểm dữ liệu còn đủ, bước nâng dữ liệu đã chạy, và phần không đổi code không bị khởi động lại.
- Các lượt dùng thử vai nhà trồng tiêu sau này cũng chạy trên hệ thống đó.
- Máy chủ thử này **không mở ra Internet**: chỉ có trong máy làm việc, mất khi phiên làm việc kết thúc, nên không mở được trên iPhone. Muốn thử trên điện thoại thật thì cần VPS thật của chủ dự án.

## Chia việc thành các PR

Mọi PR vào nhánh `v2`, mỗi PR có test và chạy CI. Xong hết thì một PR `v2` → `main`.

1. **Thiết kế** (PR này).
2. **Máy chủ và cài đặt**: toàn bộ API (tài khoản, đồng bộ, ảnh, tải và xoá dữ liệu), `cli.js`, `compose.yaml`, Caddy, sao lưu, `docs/CAI-MAY-CHU.md`; CI thêm test máy chủ với Postgres và thử cài, cập nhật, khôi phục bằng `docker compose`.
3. **App đăng nhập và đồng bộ**: `js/cloud.js`, màn Đăng nhập, Tạo tài khoản, chuyển sổ lúc đăng nhập lần đầu, gửi và tải ảnh, Playwright chạy trên cả hệ thống.
4. **Tài khoản và dữ liệu trên app**: trang Tài khoản, tải dữ liệu, xoá tài khoản, trang Dữ liệu của bạn viết lại theo mục trên.
5. **2.0.0**: số phiên bản, CHANGELOG, README, `sw.js`.

## Để sau 2.0.0

- **Nhóm trên máy chủ**: thay `Nhom.gs` bằng bảng trên máy chủ, trưởng nhóm có tài khoản riêng, vẫn chỉ hiện số gộp khi đủ 3 hộ.
- **Nhiều người một vườn**: mời người nhà cùng ghi, mỗi người một quyền (ghi, chỉ xem).
- Đăng nhập bằng mã gửi qua Zalo hay SMS nếu sau này có kinh phí.
- Trang quản trị trên web cho hợp tác xã.
