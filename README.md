# Nongdan

Nhật ký vườn cho nông dân: ghi ca làm, kho phân thuốc, tiền công, chi phí theo tuần, tháng, vụ. Hiện làm kỹ nhất cho cà phê, tiêu và sầu riêng.

Mở app: https://joshungpv.github.io/Nongdan/ (sau khi bật GitHub Pages, xem bên dưới).

## App làm được gì

- **Ghi việc mỗi ngày:** thêm ca làm (tưới, bón, phun, cắt cành, làm cỏ, thu hoạch) kèm lô, thời tiết, hình ảnh, ghi chú. Bấm một việc ở màn hình Hôm nay là mở sẵn biểu mẫu.
- **Công thức pha:** lưu cách pha cho một bình, một phuy hay 100 cây. Khi ghi ca, chọn công thức và số bình, app tự tính lượng dùng và trừ kho.
- **Kho:** nhập hàng, tồn đầu, kiểm kho, giá nhập trung bình, báo khi sắp hết.
- **Nhân công:** tính tiền công theo ca, ghi lần trả, biết còn nợ ai bao nhiêu.
- **Chi phí:** theo tuần, tháng, vụ; chia theo phân bón, thuốc, vật tư, nhân công, khác; theo lô và theo mặt hàng. Xem "theo lúc dùng" hoặc "theo tiền đã chi".
- **Lịch:** lịch tháng, nhắc việc (lặp lại được), đợt ra hoa, tuổi trái, ngày thu dự kiến.
- **Thời tiết:** nhiệt độ, lượng mưa 7 ngày qua và 7 ngày tới tại vườn, lịch tưới.
- **Cẩm nang:** các giai đoạn chăm sóc sầu riêng, cà phê, tiêu. Sửa được theo kinh nghiệm vườn mình.

## Yên tâm

- Không cần mạng vẫn ghi chép bình thường. Chỉ phần thời tiết và sao lưu Google Sheets cần mạng.
- Dữ liệu nằm trong trình duyệt của máy (IndexedDB). Không có máy chủ, không thu thập thông tin của ai.
- Nút **Đồng bộ** trên thanh đầu trang: đưa dữ liệu lên Google Sheets của chính người dùng, và lấy về khi đổi máy hay trình duyệt (màn hình đầu có sẵn nút "Lấy dữ liệu từ Google Sheets"). Có thể bật tự đồng bộ sau mỗi lần ghi. Vẫn sao lưu ra file JSON được.
- Xoá dữ liệu trình duyệt hoặc mất máy mà chưa sao lưu thì sẽ mất số liệu.

## Cài lên điện thoại

- Android: mở link bằng Chrome, bấm menu ⋮ › **Thêm vào màn hình chính**.
- iPhone: mở bằng Safari, bấm **Chia sẻ** › **Thêm vào MH chính**.

## Bật GitHub Pages (làm một lần)

App là các tệp tĩnh, không cần bước build và không cần GitHub Actions.

1. Vào repo trên GitHub › **Settings** › **Pages**.
2. Ở **Build and deployment**, mục **Source** chọn **Deploy from a branch**.
3. Mục **Branch** chọn `main` và thư mục `/ (root)`, bấm **Save**.
4. Đợi vài phút, app chạy ở https://joshungpv.github.io/Nongdan/

Mọi đường dẫn trong app đều là đường dẫn tương đối, nên chạy được dưới `/Nongdan/`. Tệp `.nojekyll` để GitHub phục vụ tệp nguyên trạng.

Khi phát hành bản mới, đổi `VERSION` trong `sw.js` để điện thoại tải bản mới.

## Đồng bộ Google Sheets

Mã Apps Script ở `apps-script/Code.gs`. Người dùng tự dán vào Google Sheet của mình, đặt mã bí mật riêng và triển khai thành ứng dụng web. Hướng dẫn từng bước có trong app (Cài đặt › Đồng bộ Google Sheets) và ở đầu tệp `Code.gs`. Không có khoá hay mã bí mật nào nằm trong repo này.

Khi đổi trình duyệt: mở Nongdan, bấm "Lấy dữ liệu từ Google Sheets", dán lại đường dẫn ứng dụng web và mã bí mật. Ảnh không được đồng bộ.

## Chạy trên máy để sửa

```bash
python3 -m http.server 8000
```

Rồi mở http://localhost:8000. Muốn xem thử có số liệu, bấm "Xem thử với vườn mẫu" ở màn hình đầu.

## Cấu trúc

```
index.html, app.css, manifest.webmanifest, sw.js   khung app, chạy không mạng
icons/                                              logo, biểu tượng cài lên máy
js/db.js       lưu trong IndexedDB
js/store.js    dữ liệu, tính kho, công nợ, chi phí
js/views/      từng màn hình
js/weather.js  thời tiết Open-Meteo
js/backup.js   sao lưu file, đồng bộ Google Sheets
js/views/sync.js  hộp Đồng bộ
apps-script/   mã dán vào Google Sheets
```

## Ghi chú

- Thời tiết lấy từ [Open-Meteo](https://open-meteo.com). Gói miễn phí của Open-Meteo dành cho dùng phi thương mại; nếu bán app, cần xem lại điều khoản của họ.
- Số ngày từ ra hoa tới thu hoạch chỉ là số gợi ý ban đầu, người dùng sửa theo giống và vườn.

## Giấy phép

MIT, xem tệp [LICENSE](LICENSE).
