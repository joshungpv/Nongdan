<p align="center">
  <img src="icons/logo.svg" alt="Logo Nongdan" width="140" height="140">
</p>

<h1 align="center">Nongdan</h1>

<p align="center">
  <strong>Nhật ký canh tác số cho nhà vườn.</strong><br>
  Ghi ca làm, kho và chi phí mỗi ngày; ghi thu hoạch, phơi, bán và biết lời lỗ cả vụ. Dữ liệu lưu ngay trên thiết bị.
</p>

<p align="center">
  <a href="https://joshungpv.github.io/Nongdan/"><img src="https://img.shields.io/badge/M%E1%BB%9F_app-joshungpv.github.io%2FNongdan-2e7d32" alt="Mở app"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/Phi%C3%AAn_b%E1%BA%A3n-2.2.0-2e7d32" alt="Phiên bản 2.2.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Gi%E1%BA%A5y_ph%C3%A9p-MIT-0E2A22" alt="Giấy phép MIT"></a>
  <img src="https://img.shields.io/badge/Ch%E1%BA%A1y_offline-PWA-5a8f29" alt="Chạy offline, PWA">
</p>

**Phiên bản 2.2.0** (26/12/2026). Link app luôn chạy bản mới nhất trên `main`, kể cả phần đã gộp mà chưa ra bản (mục "Bản sau" trong CHANGELOG). Những gì có trong từng bản: [CHANGELOG.md](CHANGELOG.md).

Ghi việc hằng ngày, app tự cộng chi phí theo tuần, tháng, vụ. Đến mùa hái, ghi số ký hái ở từng lô, phơi tươi ra khô, từng lần bán, app tính lời lỗ cả vụ, giá thành mỗi ký và người mua còn nợ bao nhiêu. Hiện làm kỹ nhất cho cà phê, tiêu và sầu riêng.

Từ bản 2.0.0, hợp tác xã hay nhóm nông dân có thể tự cài máy chủ Nongdan bằng Docker Compose để bà con có tài khoản: đăng nhập bằng số điện thoại, mở sổ vườn trên nhiều máy, đổi điện thoại không mất sổ và ảnh. Không cài máy chủ thì app vẫn chạy như trước trên GitHub Pages. Xem mục [Tài khoản và máy chủ riêng](#tài-khoản-và-máy-chủ-riêng).

Mở app: https://joshungpv.github.io/Nongdan/

![Nongdan trên máy tính](docs/anh/0-may-tinh.png)

## Bắt đầu trong 4 bước

1. Mở link app bằng Chrome (Android) hoặc Safari (iPhone), rồi thêm vào màn hình chính (xem mục Cài lên điện thoại).
2. Ở màn hình chào, bấm **Xem thử với vườn mẫu** để bấm thử, hoặc **Bắt đầu: thêm vườn, lô** để nhập vườn thật. Đổi máy thì bấm **Lấy dữ liệu từ Google Sheets**, hoặc **Mở file sao lưu** nếu đã tải file từ máy cũ.
3. Mỗi ngày bấm nút **+ Thêm ca** màu đỏ để ghi ca làm.
4. Cất sổ để đổi máy không mất: ở Hôm nay bấm **Tải file sao lưu** rồi gửi file vào Zalo hay Drive của mình, hoặc bấm **Đồng bộ** để đưa lên Google Sheets của mình. Dùng app trên máy chủ Nongdan riêng thì bấm **Đăng nhập** ở góc trên (chưa có tài khoản thì chọn **Tạo tài khoản**), app tự đồng bộ.

## Hình ảnh

Ảnh chụp từ vườn mẫu có sẵn trong app, và từ một vườn tiêu dùng thử (Thu hoạch, Phơi xong, Nhập và xuất Excel).

<table>
<tr>
<td width="50%" valign="top"><img src="docs/anh/1-man-hinh-chao.png" alt="Màn hình chào"><br><b>Màn hình chào:</b> thử vườn mẫu, bắt đầu vườn mới, hoặc lấy dữ liệu cũ từ Google Sheets hay file sao lưu.</td>
<td width="50%" valign="top"><img src="docs/anh/2-hom-nay.png" alt="Hôm nay"><br><b>Hôm nay:</b> việc cần làm, hàng sắp hết, tiền công còn nợ, thời tiết ở vườn.</td>
</tr>
<tr>
<td colspan="2" valign="top"><img src="docs/anh/3-ghi-ca-lam.png" alt="Ghi ca làm"><br><b>Ghi ca làm:</b> chọn việc, lô, công thức pha và số bình. App tự tính lượng thuốc, tiền vật tư, tiền công, và trừ kho.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/9-thu-hoach.png" alt="Thu hoạch và bán"><br><b>Thu hoạch & bán:</b> lời lỗ cả vụ và từng loại cây, giá thành mỗi ký, người mua còn nợ.</td>
<td valign="top"><img src="docs/anh/10-phoi-xong.png" alt="Phơi xong"><br><b>Phơi xong:</b> ghi bao nhiêu ký tươi ra bao nhiêu ký khô. App điền sẵn số ký tươi của lô, cho biết tỉ lệ.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/4-kho.png" alt="Kho"><br><b>Kho:</b> tồn từng món, giá bình quân trong kho, báo khi sắp hết. Nhập hàng, kiểm kho ngay tại đây.</td>
<td valign="top"><img src="docs/anh/5-chi-phi.png" alt="Chi phí"><br><b>Chi phí:</b> theo tuần, tháng, vụ; chia theo phân bón, thuốc, vật tư, nhân công.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/6-nhan-cong.png" alt="Nhân công"><br><b>Nhân công:</b> số công, giá công, còn nợ ai bao nhiêu. Bấm vào tên để ghi lần trả.</td>
<td valign="top"><img src="docs/anh/7-lich.png" alt="Lịch"><br><b>Lịch:</b> nhắc việc, đợt ra hoa, tuổi trái và ngày thu dự kiến.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/11-xuat-excel.png" alt="Nhập và xuất Excel"><br><b>Nhập và xuất Excel:</b> đưa sổ cũ vào app, hoặc tải sổ vườn ra file Excel để xem, in, gửi người khác.</td>
<td valign="top"><img src="docs/anh/8-dong-bo.png" alt="Đồng bộ Google Sheets"><br><b>Đồng bộ:</b> đưa dữ liệu lên Google Sheets của mình, lấy về khi đổi máy. Có thể bật tự đồng bộ.</td>
</tr>
</table>

## App làm được gì

Mỗi tính năng một dòng. Cách dùng chi tiết ở [docs/HUONG-DAN.md](docs/HUONG-DAN.md).

- **Ca làm:** ghi tưới, bón, phun, cắt cành, làm cỏ, thu hoạch kèm lô, ảnh, ghi chú; công thức pha tự tính lượng dùng và trừ kho.
- **Kho và đại lý:** nhập hàng nhiều món một lần, ảnh nhãn và hoá đơn, mua chịu, trả nợ dần, báo sắp hết.
- **Nhân công:** tiền công theo công hoặc theo ký hái, ghi lần trả, biết còn nợ ai bao nhiêu.
- **Sơ đồ trụ:** chia lô thành hàng và trụ (hoặc cây), chạm từng trụ để ghi bệnh, chết, trồng dặm, chỗ trống kèm ảnh; trụ có chuyện hiện màu để thấy bệnh lan theo hướng nào; giao việc theo trụ và gửi danh sách cho người làm. Chỉ ghi trụ có chuyện. Đứng ở 3 trụ góc bấm **Đo vị trí lô** thì app biết khoảng cách trụ, hàng, diện tích trồng, có nút **Tôi đang ở trụ nào?** khi đi trong vườn, và xem lô theo hình thật hay cả vườn. Vị trí này chỉ nằm trên máy.
- **Thu hoạch và bán:** số ký hái từng lô, phơi tươi ra khô, từng lần bán; lời lỗ cả vụ, giá thành mỗi ký, kg/trụ, người mua còn nợ.
- **Chi phí:** theo tuần, tháng, vụ, theo lô và mặt hàng.
- **Lịch và kế hoạch:** nhắc việc, đợt ra hoa, ngày thu dự kiến, kế hoạch cả năm từ mẫu theo cây.
- **Thời tiết:** mưa, nắng 7 ngày qua và 7 ngày tới tại vườn.
- **Cẩm nang và Sổ tay:** chăm sóc theo cây và giai đoạn, sửa theo kinh nghiệm vườn mình.
- **Hỏi:** Google, Claude, Gemini và nhóm Facebook, Zalo với câu hỏi soạn sẵn; app không tự gửi hay đăng gì.
- **Chụp ảnh hỏi sâu bệnh:** chụp lá, gốc, rễ, app soạn câu hỏi kèm lô, tuổi cây, thời tiết, lần phun gần nhất rồi gửi ảnh sang Claude hoặc Gemini. Chỉ là gợi ý, ảnh được lưu vào nhật ký của lô.
- **Nhập và xuất Excel:** đưa sổ cũ từ Excel, CSV, Google Sheets vào app; xuất sổ vườn ra Excel.
- **Đồng bộ và sao lưu:** ra file (Hôm nay nhắc khi lâu chưa sao lưu), lên Google Sheets của chính mình, hoặc tài khoản trên máy chủ Nongdan riêng.
- **Nhóm:** so giá vật tư và chi phí mỗi cây với bà con, chỉ hiện số gộp.

Cách nhập sổ cũ, cài đồng bộ Google Sheets và lập nhóm cũng ở [docs/HUONG-DAN.md](docs/HUONG-DAN.md).

## Yên tâm

- Không cần mạng vẫn ghi chép bình thường. Chỉ phần thời tiết, sao lưu Google Sheets và mở Google, Claude, Gemini, Facebook cần mạng.
- Dữ liệu nằm trong trình duyệt của máy (IndexedDB). Bản trên GitHub Pages không có máy chủ riêng; người làm app không nhận và không xem được sổ vườn của ai. Chỉ khi bà con đăng nhập tài khoản trên máy chủ Nongdan do hợp tác xã, nhóm tự cài thì sổ mới lưu thêm ở máy chủ đó. Dữ liệu chỉ rời máy khi người dùng bấm, xem mục [Dữ liệu của bạn](#dữ-liệu-của-bạn).
- Nút **Đồng bộ** trên thanh đầu trang đưa dữ liệu lên Google Sheets của chính người dùng, và lấy về khi đổi máy hay trình duyệt. Vẫn sao lưu ra file được.
- Xoá dữ liệu trình duyệt hoặc mất máy mà chưa sao lưu thì sẽ mất số liệu.

## Dữ liệu của bạn

Trong app có trang **Dữ liệu của bạn** (Mục khác › Dữ liệu của bạn) nói cùng nội dung này, kèm những gì đang bật trên máy.

Dữ liệu chỉ rời máy khi người dùng bấm:

| Khi bấm | Đi đâu | Gồm gì |
|---|---|---|
| Đồng bộ Google Sheets | Google Sheet của chính người dùng, trên máy chủ Google ở nước ngoài | Cả sổ vườn, kể cả tên, số điện thoại người làm, đại lý; không có ảnh |
| Gửi cho nhóm, báo sâu bệnh | Google Sheet của trưởng nhóm | Chỉ những dòng đã xem trước và chọn gửi, kèm tên hiển thị và thôn, xã. Cần đánh dấu ô Tôi đồng ý; bảng tính ghi lúc đồng ý |
| Thời tiết | Open-Meteo, máy chủ ở châu Âu | Vị trí vườn, làm tròn còn khoảng 1 km; chữ gõ khi tìm tên xã |
| Hỏi Google, Claude, Gemini, đăng Facebook, Zalo | Nơi người dùng tự dán, tự đăng | Câu hỏi app chép vào máy; app không tự gửi |
| Chụp ảnh hỏi sâu bệnh | Claude hoặc Gemini, do người dùng chọn trong bảng chia sẻ | Ảnh (đã bỏ thông tin vị trí trong ảnh) và câu hỏi, chỉ khi bấm Gửi |
| Báo lỗi | Người nhận do người dùng chọn trên Zalo | Nhật ký lỗi đã che đường dẫn, mã, dãy số dài |
| Xuất Excel, sao lưu ra file | File trên máy | Cả sổ vườn; chỉ gửi người tin cậy |
| Đăng nhập tài khoản (chỉ khi app chạy trên máy chủ Nongdan tự cài, bản 2.0.0) | Máy chủ của người cài, ở nơi họ ghi trong trang Dữ liệu của bạn | Số điện thoại, tên, mật khẩu (dạng không đọc ngược được), cả sổ vườn và ảnh, tên các máy đang đăng nhập, nhật ký đăng nhập kèm một phần địa chỉ mạng |

Vị trí trụ đo ở Sơ đồ trụ (đứng ở 3 trụ góc lô) là vị trí chính xác của vườn, nên chỉ nằm trên máy đã đo: không vào file sao lưu, Google Sheets, tài khoản hay nhóm, và không gửi đi đâu.

Mỗi lần mở app, như mọi trang web, GitHub (nơi để app) nhận địa chỉ mạng (IP) của máy. Phông chữ đã gói sẵn trong app, không tải từ Google. App không đếm lượt, không quảng cáo, không dùng cookie theo dõi.

Tài khoản (bản 2.0.0, chỉ có trên máy chủ tự cài, không có trên GitHub Pages): người cài máy chủ là người giữ dữ liệu, xem được dữ liệu trên máy chủ, và ghi tên liên hệ, nơi đặt máy chủ vào file `.env` để app hiện cho người dùng trước khi họ đồng ý. Tạo tài khoản cần đánh dấu ô Tôi đồng ý; máy chủ ghi lúc đồng ý. Trong Cài đặt, thẻ Tài khoản: **Tải dữ liệu tài khoản** (file mở lại được bằng app), **Tải ảnh (.zip)**, **Xoá tài khoản** (xoá ngay trên máy chủ, bản sao lưu tự hết sau số ngày đã cài, mặc định 14). Việc của người cài máy chủ theo Nghị định 356 ở [docs/CAI-MAY-CHU.md](docs/CAI-MAY-CHU.md).

Xoá: nút **Xoá vị trí** ở Thời tiết, **Xoá vị trí lô** ở Sơ đồ trụ (trong Đo lại vị trí), **Rời nhóm** ở Nhóm (xoá các dòng nhà mình khỏi bảng tính nhóm), **Xoá toàn bộ dữ liệu** ở Cài đặt, và xoá bảng tính Nongdan trong Google Drive.

Sổ vườn có tên, số điện thoại của người làm thuê, đại lý, người mua. Chỉ ghi khi cần và không chia sẻ file hay Sheet cho người lạ. Trưởng nhóm giữ số liệu của các nhà nên chỉ dùng cho nhóm và xoá dòng của nhà nào xin xoá.

Hỏi về dữ liệu: mở một mục ở [trang góp ý trên GitHub](https://github.com/joshungpv/Nongdan/issues). Dùng tài khoản thì hỏi người giữ máy chủ, tên liên hệ có trong trang Dữ liệu của bạn.

## Giới hạn đã biết

- **Ảnh không đi theo đồng bộ Google Sheets hay file sao lưu.** Ảnh ca làm, ảnh sản phẩm, ảnh hoá đơn chỉ nằm trên máy đã chụp. Dùng tài khoản trên máy chủ Nongdan riêng thì ảnh đi theo.
- **Tài khoản mới thử trên máy chủ dựng thử,** chưa chạy với nhà vườn thật. Hai máy cùng sửa một mục thì bản gửi sau thắng; cả hai máy được báo, xem được hai bản và lấy lại bản của máy mình (máy chủ giữ bản cũ 30 ngày).
- **Chưa thử trên nhiều điện thoại.** App được kiểm tự động trên trình duyệt giả cỡ màn hình iPhone và Android, chưa thử đủ các dòng điện thoại thật.
- **Đo vị trí lô chưa thử ngoài vườn thật.** GPS điện thoại thường sai vài mét, nên "Tôi đang ở trụ nào?" có thể lệch 1, 2 trụ; dưới tán cây dày sai số lớn hơn.
- **Đồng bộ Google Sheets và chế độ nhóm chưa thử trên Google Sheet thật.** Mã Apps Script (`apps-script/Code.gs`, `apps-script/Nhom.gs`) mới được kiểm bằng test. Cài đồng bộ cần làm một lần (dán mã, triển khai), dễ nhất là trên máy tính.
- **Trang Thu hoạch và bán, Sơ đồ trụ trong file Excel xuất ra là để xem.** Nhập lại file thì app đọc lại ca làm, nhập hàng, chi phí khác và lần trả tiền; thu hoạch, bán và sơ đồ trụ thì ghi trong app.

## Tài khoản và máy chủ riêng

Bản 2.0.0 có thêm máy chủ Nongdan để cài trên một máy chủ thuê (VPS) có tên miền. Cài một lệnh:

```sh
cp .env.example .env   # điền tên miền, mật khẩu cơ sở dữ liệu, người giữ dữ liệu
docker compose up -d --build
```

Lệnh này dựng app, máy chủ, cơ sở dữ liệu PostgreSQL, HTTPS tự động và sao lưu mỗi đêm. Cập nhật: `./deploy/cap-nhat.sh` (sao lưu trước, chỉ dựng lại phần có đổi, dữ liệu giữ nguyên). Hướng dẫn từng bước và việc của người giữ dữ liệu theo Nghị định 356: [docs/CAI-MAY-CHU.md](docs/CAI-MAY-CHU.md).

Trên máy chủ đó, bà con tạo tài khoản bằng số điện thoại và mật khẩu (không cần tin nhắn), đăng nhập trên nhiều máy, mọi thứ vẫn ghi vào máy trước nên mất mạng vẫn dùng được. Trong Cài đặt có đổi mật khẩu, xem máy đang đăng nhập, tải dữ liệu, xoá tài khoản.

## Cài lên điện thoại

- Android: mở link bằng Chrome, bấm menu ⋮ › **Thêm vào màn hình chính**.
- iPhone: mở bằng Safari, bấm **Chia sẻ** › **Thêm vào MH chính**.

## Dành cho người sửa mã

Chạy trên máy, kiểm tra, đưa lên GitHub Pages, ra bản mới và cấu trúc thư mục: [docs/PHAT-TRIEN.md](docs/PHAT-TRIEN.md). Trước khi bấm nút **Phát hành** (Actions › Phát hành › Run workflow), dùng thử theo vai theo [docs/DUNG-THU-TRUOC-PHAT-HANH.md](docs/DUNG-THU-TRUOC-PHAT-HANH.md) rồi đánh dấu ô "Đã dùng thử theo vai"; chưa đánh dấu thì nút dừng. Trước khi sửa mã, đọc [AGENTS.md](AGENTS.md) và [ARCHITECTURE.md](ARCHITECTURE.md).

## Giấy phép

MIT, xem tệp [LICENSE](LICENSE).
