# Cài Nongdan lên máy chủ (bản 2.0.0)

Hướng dẫn này dành cho người quản lý: hợp tác xã, tổ hợp tác hay một người rành máy tính trong xóm. Bà con chỉ cần mở trang web và đăng nhập, không phải đọc phần này.

Không cài máy chủ thì app vẫn chạy như bản 1.x: dữ liệu nằm trên điện thoại, mở ở https://joshungpv.github.io/Nongdan/.

## Cần chuẩn bị

- **Máy chủ thuê (VPS):** Ubuntu 22.04 hoặc 24.04, 1 CPU, 1 GB RAM, 20 GB ổ đĩa là đủ cho vài trăm hộ. Nên thuê máy đặt ở Việt Nam (xem mục [Dữ liệu cá nhân](#dữ-liệu-cá-nhân-nghị-định-356)).
- **Tên miền:** ví dụ `nongdan.hoptacxa.vn`. Vào trang quản lý tên miền, tạo bản ghi `A` trỏ về địa chỉ IP của máy chủ. Chờ vài phút cho bản ghi có hiệu lực.
- **Cổng 80 và 443 mở** trên tường lửa của nhà cung cấp máy chủ. Caddy dùng hai cổng này để xin chứng chỉ HTTPS miễn phí và phục vụ trang.

## Cài lần đầu

Đăng nhập vào máy chủ bằng SSH, rồi chạy lần lượt:

```sh
# 1. Cài Docker (một lần)
curl -fsSL https://get.docker.com | sh

# 2. Lấy mã Nongdan
git clone https://github.com/joshungpv/Nongdan.git
cd Nongdan

# 3. Tạo file cấu hình
cp .env.example .env
nano .env
```

Trong `.env`, điền ít nhất hai dòng:

- `DOMAIN=` tên miền đã trỏ về máy chủ, ví dụ `nongdan.hoptacxa.vn`.
- `POSTGRES_PASSWORD=` một chuỗi dài ngẫu nhiên. Tạo bằng lệnh `openssl rand -hex 24` rồi dán vào.

Nên điền thêm `DATA_CONTACT` (số Zalo hay email người giữ dữ liệu) và `DATA_LOCATION` (ví dụ "Máy chủ thuê của công ty X, đặt tại Hà Nội"). Hai dòng này hiện trên trang Dữ liệu của bạn trong app.

Lưu file (Ctrl+O, Enter, Ctrl+X), rồi chạy:

```sh
docker compose up -d --build
```

Lệnh này tự làm hết:

- dựng app, máy chủ, cơ sở dữ liệu PostgreSQL và Caddy;
- tạo cơ sở dữ liệu và các bảng, không cần gõ SQL;
- xin chứng chỉ HTTPS cho tên miền;
- bật sao lưu tự động mỗi ngày.

Lần đầu mất vài phút. Xong thì mở `https://tên-miền-của-bạn` trên điện thoại: app hiện như thường, thêm nút Đăng nhập.

### Kiểm tra máy chủ đã chạy

```sh
docker compose ps
```

Bốn dòng `db`, `api`, `caddy`, `backup` đều phải ở trạng thái `Up`, riêng `db` và `api` có thêm `(healthy)`. Có dòng nào lỗi thì xem nhật ký:

```sh
docker compose logs --tail=50 api
docker compose logs --tail=50 caddy
```

Caddy báo lỗi xin chứng chỉ thường là do tên miền chưa trỏ đúng IP, hoặc cổng 80, 443 bị chặn.

## Tài khoản cho bà con

Mặc định (`ALLOW_SIGNUP=true`) bà con tự tạo tài khoản bằng số điện thoại và mật khẩu. Khi tạo, app hiện một **mã khôi phục**; nhắc bà con chụp lại hoặc chép ra giấy, vì quên mật khẩu thì cần mã này.

Chống dò mật khẩu: mỗi địa chỉ mạng chỉ được nhập sai 30 lần mỗi giờ (`AUTH_FAILS_PER_HOUR`), và mỗi tài khoản nhập sai 5 lần thì khoá 15 phút. Lần đăng nhập đúng không bị đếm, nên cả lớp tập huấn dùng chung một wifi vẫn đăng nhập được. Mỗi địa chỉ mạng tạo được 100 tài khoản mỗi giờ (`SIGNUPS_PER_HOUR`); buổi tập huấn đông hơn thì nâng số này trong `.env` rồi chạy `docker compose up -d`.

Muốn chỉ người quản lý tạo tài khoản, đặt `ALLOW_SIGNUP=false` trong `.env`, chạy lại `docker compose up -d`, rồi tạo từng người:

```sh
docker compose exec api node cli.js tao-tai-khoan 0912345678 "Anh Ba Tiêu"
```

Lệnh in ra mật khẩu tạm và mã khôi phục. Gửi hai mã này cho chủ tài khoản. Lần đăng nhập đầu, họ đọc và đồng ý cách lưu dữ liệu.

Bà con quên cả mật khẩu lẫn mã khôi phục:

```sh
docker compose exec api node cli.js dat-lai-mat-khau 0912345678
```

Lệnh in mật khẩu tạm mới và đăng xuất tài khoản đó khỏi mọi máy. Chỉ làm khi đã chắc người hỏi đúng là chủ số điện thoại.

Đếm số tài khoản: `docker compose exec api node cli.js so-tai-khoan`.

## Cập nhật lên bản mới

Khi Nongdan có bản mới, chạy một lệnh ở thư mục `Nongdan`:

```sh
./deploy/cap-nhat.sh
```

Lệnh này:

1. sao lưu cơ sở dữ liệu và ảnh vào `backups/`;
2. lấy mã mới (`git pull`);
3. dựng lại và khởi động lại **chỉ phần có thay đổi**. Phần nào không đổi thì vẫn chạy, không bị ngắt;
4. dọn các bản dựng cũ cho đỡ tốn ổ đĩa.

Giữ Docker ở bản mới: thỉnh thoảng chạy lại `curl -fsSL https://get.docker.com | sh` (hoặc `apt upgrade`). Docker quá cũ có thể khởi động lại cả phần máy chủ không đổi mã mỗi lần cập nhật; không mất dữ liệu nhưng trang ngưng vài giây.

Dữ liệu của bà con nằm trong các ổ dữ liệu riêng của Docker (`db-data`, `photos`), nên cập nhật không làm mất. Nếu bản mới cần đổi cấu trúc dữ liệu, máy chủ tự nâng khi khởi động. Nâng lỗi thì máy chủ dừng lại và giữ nguyên dữ liệu cũ; khi đó xem `docker compose logs api` và báo lỗi trên GitHub.

Điện thoại của bà con tự nhận bản app mới khi có mạng, hiện "Có bản mới của Nongdan" và nút Tải lại.

> **Đừng bao giờ chạy `docker compose down -v`.** Chữ `-v` xoá luôn ổ dữ liệu, tức là xoá hết nhật ký và ảnh của mọi người. Muốn tắt máy chủ thì dùng `docker compose stop` hoặc `docker compose down` (không có `-v`).

## Sao lưu và khôi phục

Máy chủ tự sao lưu mỗi ngày lúc `BACKUP_HOUR` giờ (mặc định 2 giờ sáng) vào thư mục `backups/`, giữ `BACKUP_KEEP_DAYS` ngày (mặc định 14). Mỗi lần có hai file:

- `nongdan-NGÀY.dump`: cơ sở dữ liệu;
- `anh-NGÀY.tar.gz`: ảnh.

Sao lưu ngay lúc này: `docker compose run --rm backup ngay`.

**Chép bản sao lưu ra khỏi máy chủ** ít nhất mỗi tuần, vì máy chủ hỏng thì thư mục `backups/` cũng mất theo. Ví dụ, từ máy tính của bạn:

```sh
scp -r root@IP-máy-chủ:Nongdan/backups ./nongdan-backups
```

Khôi phục (thay **toàn bộ** dữ liệu đang có bằng bản sao lưu):

```sh
./deploy/khoi-phuc.sh backups/nongdan-NGÀY.dump backups/anh-NGÀY.tar.gz
```

Lệnh hỏi lại, phải gõ `CO` mới làm. Trong lúc khôi phục, trang web tạm ngưng vài phút.

Chuyển sang máy chủ mới: cài lần đầu trên máy mới như trên, chép thư mục `backups/` sang, chạy lệnh khôi phục, rồi trỏ tên miền về IP mới.

## Dữ liệu cá nhân (Nghị định 356)

Khi cài máy chủ, **người quản lý máy chủ là bên giữ dữ liệu cá nhân của bà con** (số điện thoại, tên, nhật ký vườn, ảnh). Phần này không phải tư vấn pháp lý; nếu hợp tác xã có nhiều hộ, nên hỏi luật sư hay cán bộ phụ trách.

- **Thông báo rõ:** điền `DATA_CONTACT` và `DATA_LOCATION` trong `.env`. App tự hiện cho bà con trên trang Dữ liệu của bạn, kèm việc lưu gì, lưu ở đâu, giữ bao lâu.
- **Bà con tự lấy và xoá dữ liệu:** trong app có nút tải toàn bộ dữ liệu và nút xoá tài khoản. Xoá tài khoản thì máy chủ xoá ngay nhật ký và ảnh; bản sao lưu cũ tự hết hạn sau `BACKUP_KEEP_DAYS` ngày.
- **Máy chủ đặt ở nước ngoài:** dữ liệu cá nhân bị chuyển ra nước ngoài, có thể phải lập hồ sơ đánh giá tác động chuyển dữ liệu. Thuê máy chủ đặt ở Việt Nam thì tránh được việc này.
- **Giữ an toàn:** không cho ai khác đăng nhập máy chủ, không đưa file `.env` lên mạng, cập nhật bản mới đều đặn, chép bản sao lưu về nơi chỉ mình bạn mở được.
- **Khi bị lộ dữ liệu** (máy chủ bị xâm nhập, mất ổ đĩa có bản sao lưu…):
  1. Đổi `POSTGRES_PASSWORD`, đổi mật khẩu đăng nhập máy chủ, chạy `./deploy/cap-nhat.sh`.
  2. Báo cơ quan chuyên trách bảo vệ dữ liệu cá nhân (Cục A05, Bộ Công an) trong thời hạn luật định, hiện là 72 giờ kể từ khi biết. Kiểm lại văn bản mới nhất.
  3. Báo cho bà con có dữ liệu bị lộ, nói rõ lộ gì và họ nên làm gì (ví dụ đổi mật khẩu).
  4. Ghi lại việc đã xảy ra và đã làm.

## Các lệnh hay dùng

| Việc | Lệnh |
|---|---|
| Xem tình trạng | `docker compose ps` |
| Xem nhật ký máy chủ | `docker compose logs --tail=100 api` |
| Cập nhật bản mới | `./deploy/cap-nhat.sh` |
| Sao lưu ngay | `docker compose run --rm backup ngay` |
| Khôi phục | `./deploy/khoi-phuc.sh backups/….dump backups/….tar.gz` |
| Tạo tài khoản | `docker compose exec api node cli.js tao-tai-khoan SỐ "Tên"` |
| Đặt lại mật khẩu | `docker compose exec api node cli.js dat-lai-mat-khau SỐ` |
| Tắt tạm | `docker compose stop` |
| Bật lại | `docker compose up -d` |

Thiết kế chi tiết của bản 2.0.0 ở [docs/v2-thiet-ke.md](v2-thiet-ke.md).
