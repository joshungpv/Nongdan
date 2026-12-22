# Dành cho người sửa mã

Phần này cho người sửa hay đưa Nongdan lên mạng. Bà con dùng app không cần đọc.

Trước khi sửa mã, đọc [AGENTS.md](../AGENTS.md) (việc luôn làm và không bao giờ làm) và [ARCHITECTURE.md](../ARCHITECTURE.md) (app ghép với nhau thế nào).

## Chạy trên máy để sửa

App không cần build: đưa nguyên thư mục lên GitHub Pages là chạy. Các gói trong `package.json` chỉ dùng để kiểm tra khi sửa mã, người dùng không tải chúng.

```bash
npm install          # một lần
npm run serve        # mở http://localhost:4173/Nongdan/
npm run check        # ESLint + kiểm kiểu (tsc) + test, phải xanh trước khi gộp
```

`npm test` chạy các test trong `tests/` bằng Node (không cần trình duyệt), trong đó có 5 luồng chính: ghi ca làm trừ kho, nhập hàng có nợ đại lý, trả công thợ, sao lưu rồi mở lại file, nhập từ Excel.

Thử trên màn hình điện thoại bằng trình duyệt thật (Playwright):

```bash
npx playwright install chromium webkit   # một lần
npm run e2e
```

GitHub Actions tự chạy `npm run check` cho mỗi PR và mỗi lần gộp vào `main` (file `.github/workflows/check.yml`). Dấu xanh trên PR nghĩa là kiểm tra đã qua.

Muốn xem thử có số liệu, bấm "Xem thử với vườn mẫu" ở màn hình đầu.

## Bật GitHub Pages (làm một lần)

App là các tệp tĩnh, không cần bước build và không cần GitHub Actions.

1. Vào repo trên GitHub › **Settings** › **Pages**.
2. Ở **Build and deployment**, mục **Source** chọn **Deploy from a branch**.
3. Mục **Branch** chọn `main` và thư mục `/ (root)`, bấm **Save**.
4. Đợi vài phút, app chạy ở https://joshungpv.github.io/Nongdan/

Mọi đường dẫn trong app đều là đường dẫn tương đối, nên chạy được dưới `/Nongdan/`. Tệp `.nojekyll` để GitHub phục vụ tệp nguyên trạng.

Khi ra bản mới, làm theo mục Ra bản mới ở dưới để điện thoại tải bản mới.

## Ra bản mới

Số phiên bản theo kiểu `chính.phụ.sửa` (như 1.0.0):

- Sửa lỗi, không đổi cách dùng: tăng số cuối (1.0.1).
- Thêm tính năng, dữ liệu cũ vẫn dùng được: tăng số giữa (1.1.0).
- Đổi lớn, người dùng phải làm thêm gì đó (như dán lại `Code.gs`): tăng số đầu (2.0.0).

Mỗi lần ra bản:

1. Đổi `version` trong `package.json` và dòng "Phiên bản" ở đầu `README.md`. Bản có đổi máy chủ thì đổi cả `version` trong `server/src/config.js` và `server/package.json`.
2. Thêm một mục mới ở đầu `CHANGELOG.md`: số bản, ngày, những gì thêm và sửa.
3. Đổi `VERSION` trong `sw.js` (như `nongdan-v26`) để điện thoại tải bản mới. Số này tăng mỗi lần đổi tệp của app, kể cả giữa hai bản phát hành, nên không cần trùng với số phiên bản.
4. `npm run check` xanh, mở PR, gộp vào `main`.
5. Dùng thử theo vai bản trên `main` như [docs/DUNG-THU-TRUOC-PHAT-HANH.md](DUNG-THU-TRUOC-PHAT-HANH.md), ghi kết quả vào `docs/dung-thu-ban/<số bản>.md`.
6. Trên GitHub, vào **Actions › Phát hành › Run workflow** (bấm được cả trên điện thoại), đánh dấu ô "Đã dùng thử theo vai" rồi bấm Run. Chưa đánh dấu thì nút dừng. Nút này gắn nhãn `v1.0.1` (lấy số trong `package.json`) trên `main` và tạo bản phát hành với phần của bản đó trong `CHANGELOG.md`. Bản đã có rồi thì nút báo lỗi, không ghi đè.

Dọn nhánh cũ sau khi gộp: **Actions › Xoá nhánh phụ › Run workflow**, gõ `XOA` vào ô xác nhận. Nút xoá mọi nhánh trừ `main`, giữ lại nhánh đang có PR mở.

## Cấu trúc

```
index.html, app.css, manifest.webmanifest, sw.js   khung app, chạy không mạng
icons/                                              logo, biểu tượng cài lên máy
js/db.js       lưu trong IndexedDB
js/store.js    dữ liệu, tính kho, công nợ, chi phí
js/views/      từng màn hình
js/planTemplates.js  mẫu kế hoạch cả năm theo loại cây
js/ask.js      Hỏi Google, Claude, Gemini và Sổ tay
js/groups.js   hỏi trong nhóm Facebook, Zalo: soạn bài, bỏ thông tin riêng, nhóm của tôi
js/xlsx.js     đọc, ghi file Excel và CSV ngay trên máy, không cần thư viện ngoài
js/importRead.js  đọc ngày, tiền, việc làm; ghép cột; file Excel mẫu
js/importer.js xem trước, nhập và huỷ lần nhập
js/importExtra.js  đọc trang Trả tiền, đánh dấu mục trùng khi nhập lại
js/exporter.js xuất sổ vườn ra Excel, đúng cột của file mẫu
js/weather.js  thời tiết Open-Meteo
js/backup.js   sao lưu file, đồng bộ Google Sheets
js/migrate.js  phiên bản dữ liệu, tự nâng dữ liệu và file sao lưu cũ
js/sales.js    thu hoạch và bán: sản lượng, người mua còn nợ, lời lỗ mỗi vụ
js/plotKg.js   số ký theo lô: hái, phơi (mẻ phơi chung chia theo ký tươi mỗi lô)
js/update.js   báo có bản mới
js/team.js     chế độ nhóm: soạn phần gửi, nói chuyện với bảng tính nhóm
js/errlog.js   nhật ký lỗi trên máy, gửi qua Zalo khi bà con bấm (Cài đặt › Báo lỗi)
js/views/sync.js  hộp Đồng bộ
js/views/privacy.js  trang Dữ liệu của bạn
js/cloud.js, js/cloudApi.js  tài khoản và đồng bộ với máy chủ Nongdan (bản 2.0.0)
js/views/account.js, js/views/accountManage.js  đăng nhập, tạo tài khoản, quản lý tài khoản
apps-script/   mã dán vào Google Sheets
server/        máy chủ Nongdan (Node, PostgreSQL), chỉ dùng khi tự cài; hướng dẫn ở docs/CAI-MAY-CHU.md
compose.yaml, deploy/  cài cả bộ bằng Docker Compose (Caddy HTTPS, máy chủ, PostgreSQL, sao lưu)
tests/         test chạy bằng Node (npm test) và thử trên điện thoại (tests/e2e)
```
