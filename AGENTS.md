# Hướng dẫn cho người và AI sửa mã Nongdan

Nongdan là nhật ký vườn rẫy cho nông dân, chạy ngay trên điện thoại, không cần mạng, dữ liệu nằm trên máy người dùng. Đọc [ARCHITECTURE.md](ARCHITECTURE.md) trước khi sửa.

## Luôn làm

- Chạy `npm run check` trước khi gửi PR. Lệnh này chạy ESLint, kiểm kiểu (tsc) và toàn bộ test. Chỉ gửi khi xanh. GitHub Actions chạy lại đúng lệnh này trên mỗi PR.
- Sửa hay thêm tính năng thì thêm test trong `tests/`. Luồng người dùng bấm qua màn hình viết như `tests/journeys.test.js`.
- Đổi cách lưu dữ liệu (thêm bảng, đổi tên trường, đổi kiểu) thì làm theo hướng dẫn đầu `js/migrate.js`: tăng `SCHEMA`, thêm một bước nâng, thêm test với file sao lưu kiểu cũ.
- Thêm loại cây mới (trong `CROPS` ở `js/store.js`) hay đổi cách app làm theo cây (đếm cây hay trụ, vụ, nông sản, kế hoạch mẫu) thì sửa bảng `QUY_TAC` ở đầu `tests/quyTacCay.test.js`. Bảng này là quy tắc của từng loại cây; bài kiểm tra soát cả app theo bảng.
- Thêm bảng mới thì thêm vào `STORES` trong `js/db.js`, tăng `VERSION` ở đó, và thêm tên bảng vào `TEN_BANG` trong `apps-script/Code.gs`.
- Đổi phần gửi cho nhóm (`js/team.js`) thì sửa `apps-script/Nhom.gs` cho khớp, và giữ quy tắc: không gửi tên lô, người làm, đại lý, nợ, ghi chú, ảnh; thành viên chỉ nhận số gộp.
- Thêm hay đổi tên file trong `js/` thì cập nhật danh sách trong `sw.js` và tăng `VERSION` ở đó, nếu không app trên máy người dùng sẽ giữ bản cũ.
- Chữ trên màn hình viết tiếng Việt có dấu, câu ngắn, từ ngữ nhà nông quen dùng.
- Làm trên nhánh mới và mở PR. Không đẩy thẳng lên `main`.

## Không bao giờ

- **Không đưa dữ liệu ra khỏi máy** khi người dùng chưa bấm. Đường ra ngoài duy nhất được phép:
  - đồng bộ lên Google Sheets của chính họ (`js/backup.js`), khi họ đã dán đường dẫn;
  - hỏi thời tiết Open-Meteo bằng toạ độ vườn (`js/weather.js`);
  - các nút họ tự bấm để mở Google, Claude, Gemini, Facebook, Zalo, hay chia sẻ. Trước khi chia sẻ ra nhóm, phải bỏ tên lô, tên người, số điện thoại, số tiền (`scrub()` trong `js/groups.js`) và cho họ xem đúng chữ sẽ gửi.
  - Không thêm máy chủ, thống kê, theo dõi, quảng cáo, hay thư viện tải từ mạng.
- **Không để khoá bí mật trong mã**: không API key, mật khẩu, mã bí mật Apps Script. Repo này công khai.
- Không thêm bước build. GitHub Pages phục vụ nguyên thư mục. Gói trong `package.json` chỉ dùng khi sửa mã.
- Không tắt hay bỏ qua test cho qua.

## Giới hạn kích thước

- Mỗi file `.js` trong `js/` tối đa **300 dòng**. Dài hơn thì tách theo việc nó làm. `tests/size.test.js` kiểm điều này.
- Hàm dài quá một màn hình thì tách.
- Không thêm thư viện ngoài cho việc làm được trong vài chục dòng.

## Lệnh

```bash
npm install          # một lần
npm run serve        # mở http://localhost:4173/Nongdan/
npm run check        # lint + kiểm kiểu + test
npm run e2e          # thử trên màn hình điện thoại (cần npx playwright install một lần)
```
