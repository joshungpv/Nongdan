# Báo cáo dùng thử Nongdan: hộ trồng 1 ha tiêu

Người viết đóng vai chủ một vườn tiêu 1 ha, tải Nongdan về, đưa sổ cũ từ Excel vào, lên kế hoạch năm 2027, rồi ghi chép đều suốt 3 tháng (tháng 9 đến tháng 11/2026). Mọi số liệu trong báo cáo và ảnh là số liệu bịa để thử, không phải của người thật.

## Tóm tắt

- **Dùng được cho việc hằng ngày.** Ghi ca, trừ kho theo công thức phun, nợ đại lý, nợ công thợ và chi phí cả vụ đều ra số đúng khi đối chiếu bằng tay.
- **Lỗi nặng nhất nằm ở Nhập từ Excel:** đổi sang trang khác trong cùng file, app vẫn coi là "Ca làm" và tạo ra ca làm giả từ trang mua phân, trang chi khác.
- **Thiếu lớn nhất với người trồng tiêu:** không có chỗ ghi sản lượng, giá bán, tiền bán tiêu, nên không biết vụ này lời hay lỗ.
- Nhiều chỗ còn mang dáng sầu riêng hoặc cà phê: lô mới mặc định Cà phê, Cẩm nang mở tab Sầu riêng, đợt hoa gợi ý "giống Ri6" và 270 ngày.

## Cách thử

| | |
|---|---|
| Bản app | `main` ở commit `5f45ea5` (bản đang chạy trên GitHub Pages, `sw.js` bản `nongdan-v13`). Commit `f7c05f5` sau đó chỉ thêm GitHub Actions, không đổi mã app. |
| Nơi thử | Trang thật https://joshungpv.github.io/Nongdan/ trên trình duyệt Chrome chạy trên đám mây, cửa sổ 500 × 900 (cỡ điện thoại). Không thử trên điện thoại thật. |
| Giả lập 3 tháng | Không đổi được đồng hồ máy, nên các ca được ghi lùi ngày (05/09 đến 30/11/2026). Ngày "hôm nay" của app là 14/12/2026. |
| File sổ cũ | [so-vuon-tieu-2026.xlsx](dung-thu/so-vuon-tieu-2026.xlsx): 3 trang "Nhat ky 2026", "Mua phan thuoc", "Chi khac", có dòng tiêu đề, dòng trống và dòng "Tổng cộng" như sổ thật hay có. |
| Kiểm tra mã | `npm run check` xanh (lint, kiểm kiểu, 22 test). |

### Vườn đóng vai

- **Tên vườn:** Vườn tiêu nhà anh Tư, 1 ha, 1.800 trụ.
- **Lô 1:** 700 trụ, 0,4 ha, trồng 2016. **Lô 2:** 600 trụ, 0,35 ha, trồng 2018. **Lô 3:** 500 trụ, 0,25 ha, trồng 2021.
- **Vụ:** Vụ 2025–2026 (01/04/2025 – 31/03/2026) và Vụ 2026–2027 (01/04/2026 – 31/03/2027), vì vườn thu hoạch tiêu vào tháng 1 đến tháng 3.
- **Thợ:** Anh Bảy và Chị Lan, 300.000 đ một công.
- **Đại lý:** Đại lý Ba Thành, mua phân thuốc có khi trả liền, có khi ghi nợ.

## Hành trình và những gì thấy

### 1. Mở app lần đầu

Lần mở đầu tiên, máy hiện bản cũ còn lưu trong trình duyệt (chưa có Nhập từ Excel). Phải đóng và mở lại mới thấy bản mới, app không báo gì ([07](dung-thu/07-muc-khac.jpg) so với [08](dung-thu/08-muc-khac-ban-moi.jpg)).

Màn hình chào hỏi "Đã dùng Nongdan ở máy khác?" chỉ cho lấy từ Google Sheets hoặc file sao lưu. Người mới đang ghi sổ bằng Excel không thấy đường vào ở đây ([01](dung-thu/01-man-hinh-chao.jpg), [02](dung-thu/02-dong-bo-sheets.jpg)).

### 2. Lập vườn

Thêm lô dễ, nhưng ô Cây trồng mặc định là Cà phê, phải đổi sang Tiêu cho từng lô. Danh sách ghi "700 cây" trong khi người trồng tiêu đếm bằng "trụ" ([04](dung-thu/04-them-lo.jpg), [05](dung-thu/05-ba-lo-tieu.jpg)).

Form vụ gợi ý 01/12 đến 30/11, không khớp vụ tiêu; sửa tay được ([06](dung-thu/06-vu-mua.jpg)). Trên máy dùng chung trước đó có "Vườn mẫu"; sau khi bấm Xoá vườn mẫu, tên vườn vẫn còn "Vườn mẫu" ([03](dung-thu/03-cai-dat-ten-vuon-cu.jpg)).

### 3. Đưa sổ cũ từ Excel vào

Trang ca làm nhập rất tốt ([10](dung-thu/10-nhap-excel-xem-truoc.jpg), [11](dung-thu/11-nhap-xong.jpg)):

- tự tìm đúng dòng tiêu đề ở dòng 3, bỏ qua dòng trống và dòng "Tổng cộng";
- hiểu "Hái tiêu" là Thu hoạch, "10/3" là 10/03/2026;
- tạo luôn 3 vật tư và 2 người làm, giá công 300.000 đ.

Khi chuyển sang trang "Mua phan thuoc", app vẫn giữ loại "Ca làm" và đề nghị nhập 4 dòng mua phân thành 4 ca làm ([12](dung-thu/12-loi-doi-trang-van-la-ca-lam.jpg)). Chọn tay "Nhập hàng" thì đúng: 4 lần mua, 27.000.000 đ, tự tạo Đại lý Ba Thành ([12b](dung-thu/12b-chon-nhap-hang.jpg), [13](dung-thu/13-tao-dai-ly-khi-nhap.jpg)). Trang "Chi khac" chọn tay "Chi phí khác" cũng đúng, 4 khoản 4.780.000 đ ([14](dung-thu/14-chi-khac-chon-loai.jpg)).

Sau khi nhập, kho và chi phí vụ khớp với sổ ([15](dung-thu/15-ba-lan-nhap.jpg), [16](dung-thu/16-kho-sau-nhap.jpg), [17](dung-thu/17-chi-phi-vu-theo-luc-dung.jpg), [18](dung-thu/18-chi-phi-theo-tien-da-chi.jpg)). Sản lượng thu hoạch trong sổ chỉ vào được phần ghi chú, vì app không có ô nào cho số ký tiêu hay tiền bán.

### 4. Lên kế hoạch năm 2027

Mẫu "Tiêu" tạo sẵn 14 việc cho cả năm, có màn hình 12 tháng dễ nhìn ([19](dung-thu/19-ke-hoach-mau-tieu.jpg), [22](dung-thu/22-ke-hoach-thang-5.jpg)). Nhưng:

- chi phí dự kiến cả năm là 0 đ, phải mở từng việc để điền, và app không lấy chi phí năm trước để gợi ý ([20](dung-thu/20-ke-hoach-2027-chi-phi-0.jpg), [21](dung-thu/21-sua-viec-du-kien.jpg));
- mẫu đặt thu hoạch muộn hơn vườn này (vườn thu từ tháng 1), phải dời tay;
- dòng "kg · khoảng 0 đ" trong form không đổi khi đang gõ số lượng.

### 5. Ba tháng ghi chép (tháng 9 đến tháng 11/2026)

| Ngày | Việc | Kết quả trong app |
|---|---|---|
| 05/09 | Mua chịu Kali 300 kg và Metalaxyl 6 gói, một lần nhiều món | Nợ đại lý thêm 4.950.000 đ ([23](dung-thu/23-mua-chiu-nhieu-mon.jpg), [24](dung-thu/24-kho-sau-mua-chiu.jpg)) |
| Tháng 9 | Tạo công thức "Phun phòng chết nhanh" | Ước tính chi phí hiện 0 đ cho tới khi lưu ([25](dung-thu/25-cong-thuc-uoc-tinh-0d.jpg), [26](dung-thu/26-cong-thuc-da-luu.jpg)) |
| Tháng 9 | Ca bón Kali 300 kg, Anh Bảy 3 công | Kho tự trừ hết 300 kg Kali ([27](dung-thu/27-ca-bon-kali.jpg)) |
| 28/09 | Phun thuốc 3 lô theo công thức, 6 bình, Anh Bảy 2 công | Tự thêm dòng Metalaxyl 6 gói, tổng 1.330.000 đ ([28](dung-thu/28-ca-phun-theo-cong-thuc.jpg)) |
| 12/10 | Làm cỏ 3 lô, Chị Lan 4 công | 1.200.000 đ, giá công tự điền |
| 05/11 | Cắt cành Lô 1, Anh Bảy 2 công | 600.000 đ; thử nút Hỏi ([29](dung-thu/29-hoi-google-claude.jpg), [30](dung-thu/30-cau-hoi-se-chep.jpg), [31](dung-thu/31-hoi-nhom-facebook-zalo.jpg)) |
| 25/11 | Tưới cả vườn, Anh Bảy 1 công, dầu máy bơm 450.000 đ | 750.000 đ |
| 30/11 | Trả bớt đại lý 5.000.000 đ; trả đủ công Anh Bảy 2.400.000 đ | Nợ đại lý còn 4.130.000 đ, nợ công còn 1.200.000 đ (Chị Lan) ([33](dung-thu/33-tra-bot-no-dai-ly.jpg), [34](dung-thu/34-lich-su-cong-anh-bay.jpg), [35](dung-thu/35-nhan-cong-sau-tra.jpg)) |
| 25/05 | Ghi đợt hoa cả vườn | 203 ngày tuổi, dự kiến thu 19/02/2027 ([37](dung-thu/37-lich-dot-hoa.jpg)) |

Đối chiếu bằng tay sau 3 tháng:

- **Đại lý Ba Thành:** đã mua 31.950.000 đ, đã trả 22.820.000 đ, trước khi trả bớt còn nợ 9.130.000 đ. Đúng.
- **Nhân công:** Anh Bảy 8 công tháng 9 đến 11 là 2.400.000 đ, Chị Lan 4 công 1.200.000 đ. Đúng.
- **Chi phí Vụ 2026–2027 theo tiền đã chi:** 30.150.000 đ (22.300.000 + 5.000.000 + 2.400.000 + 450.000). Đúng ([38](dung-thu/38-chi-phi-tien-da-chi-sau-3-thang.jpg)).
- **Theo lúc dùng:** 37.460.000 đ cho 14 ca. Đúng ([39](dung-thu/39-chi-phi-luc-dung-sau-3-thang.jpg)).

Màn hình Hôm nay sau 3 tháng gom đúng những gì cần biết: trễ tưới 9 ngày, Kali sắp hết, còn nợ công 1.200.000 đ, nợ đại lý 4.130.000 đ ([36](dung-thu/36-hom-nay-sau-3-thang.jpg)). Nhật ký lọc theo tháng và lô dễ dùng ([42](dung-thu/42-nhat-ky-thang-11.jpg)).

## Những gì chạy tốt

- Ghi một ca nhanh: lô chọn lần trước được nhớ, giá công tự điền, chọn công thức là tự ra vật tư và tiền.
- Trừ kho theo công thức đúng, có hiện "kho còn 6 gói" ngay trong form.
- Mua nhiều món một lần, mua chịu, trả bớt nợ đại lý: lịch sử rõ, xoá được dòng ghi nhầm.
- Nợ công từng thợ đúng, trả công một chạm.
- Chi phí có 2 cách xem (tiền đã chi, lúc dùng) và xem theo lô; số liệu khớp.
- Nút Hỏi Google điền sẵn câu hỏi theo cây và tháng ("tiêu tháng 11 cắt tỉa thế nào"). Câu gửi nhóm Facebook, Zalo đã bỏ tên lô, tên người và số tiền. App ghi rõ "App không tự gửi gì đi".
- Nhập Excel đọc được sổ lộn xộn (dòng tiêu đề không ở dòng 1, dòng tổng cuối bảng, ngày viết tắt).
- Tải file sao lưu chạy, có lời nhắc bấm "Chép dữ liệu" nếu không thấy file ([43](dung-thu/43-sao-luu-ra-file.jpg)). Nhật ký lỗi trống trong suốt buổi thử.

## Vấn đề, xếp theo mức độ

### Nặng

1. **Đổi trang trong file Excel vẫn giữ loại "Ca làm".** Người dùng không để ý sẽ nhập 4 lần mua phân thành 4 ca làm, làm sai chi phí. Nguyên nhân: `js/views/importView.js` dòng 30 chỉ đoán lại loại khi chưa có loại (`if (!keepKind) kind = guessKind(hs)`), nên khi đổi trang không đoán lại. Ảnh [12](dung-thu/12-loi-doi-trang-van-la-ca-lam.jpg).
2. **Bản mới không tới tay người dùng ngay, không có lời báo.** Lần mở đầu chạy bản cũ còn lưu, phải mở lại lần nữa. Sửa lỗi sau này sẽ tới chậm mà người dùng không biết. Ảnh [07](dung-thu/07-muc-khac.jpg), [08](dung-thu/08-muc-khac-ban-moi.jpg).
3. **Không ghi được sản lượng và tiền bán tiêu.** Cả app chỉ có chi, không có thu, nên không trả lời được câu người trồng tiêu hỏi nhiều nhất: vụ này lời bao nhiêu, mỗi ký tiêu tốn bao nhiêu tiền làm ra.

### Vừa

4. **Kế hoạch năm ra chi phí 0 đ.** Phải điền tay từng việc; app đã có chi phí vụ trước mà không dùng để gợi ý. Mẫu tiêu đặt thu hoạch muộn hơn vườn này. Ảnh [20](dung-thu/20-ke-hoach-2027-chi-phi-0.jpg), [21](dung-thu/21-sua-viec-du-kien.jpg).
5. **Cẩm nang mở tab Sầu riêng** dù vườn chỉ có tiêu. Tab Tiêu chỉ có 4 giai đoạn, sầu riêng có 6. Ảnh [40](dung-thu/40-cam-nang-mo-sau-rieng.jpg), [41](dung-thu/41-cam-nang-tieu.jpg).
6. **Vật tư tạo từ Excel không có ngưỡng sắp hết,** nên Metalaxyl về 0 gói mà không có cảnh báo; chỉ Kali (đã đặt ngưỡng tay) được báo. Ảnh [32](dung-thu/32-kho-het-hang.jpg).
7. **Ca "Cả vườn" không chia cho các lô.** Chi phí mỗi trụ ở mục Theo lô thấp hơn thật; 1.130.000 đ nằm riêng ở dòng "Ca làm không chọn lô". Ảnh [39](dung-thu/39-chi-phi-luc-dung-sau-3-thang.jpg).
8. **Chọn lại cùng file Excel, app cho nhập lần hai mà không cảnh báo trùng.**
9. **Đợt hoa mang dáng sầu riêng:** mặc định 270 ngày tới lúc thu, ô giống gợi ý "Ri6". Ảnh [37](dung-thu/37-lich-dot-hoa.jpg).
10. **Câu hỏi chép cho Claude, Gemini mang theo nguyên văn ghi chú,** gồm cả "Chưa trả tiền công" và số cây. Có ô bỏ chọn "Việc làm gần đây", nhưng người dùng khó biết ghi chú nào sẽ đi theo. Ảnh [30](dung-thu/30-cau-hoi-se-chep.jpg).
11. **Màn hình chào không có lối "Nhập từ Excel"** cho người mới đang ghi sổ bằng Excel. Ảnh [01](dung-thu/01-man-hinh-chao.jpg).
12. **"Tốn nhiều nhất" hiện số lẻ khó hiểu** (NPK 17.053.239 đ, Metalaxyl 1.782.723 đ) do chia tiền theo giá trung bình. Ảnh [38](dung-thu/38-chi-phi-tien-da-chi-sau-3-thang.jpg).

### Nhẹ

13. Lô mới mặc định Cà phê; với tiêu nên ghi "trụ" thay cho "cây" (danh sách lô, Theo lô, câu hỏi cho AI). Ảnh [04](dung-thu/04-them-lo.jpg), [05](dung-thu/05-ba-lo-tieu.jpg).
14. Xoá vườn mẫu xong, tên vườn vẫn là "Vườn mẫu". Ảnh [03](dung-thu/03-cai-dat-ten-vuon-cu.jpg).
15. Công thức: dòng "Ước tính mỗi ..." đứng ở 0 đ khi đang gõ, chỉ cập nhật sau khi lưu (`js/views/recipes.js`). Ảnh [25](dung-thu/25-cong-thuc-uoc-tinh-0d.jpg).
16. "Các lần đã nhập" của Chi phí khác ghi "4 ca làm". Ảnh [15](dung-thu/15-ba-lan-nhap.jpg).
17. Lịch sử công của thợ: ca nhập từ file ghi "Đã trả · Đã trả (nhập từ file)" (lặp chữ), và không ghi lô nên hai ca cắt cành Lô 1 và Lô 2 cùng ngày trông như trùng. Ảnh [34](dung-thu/34-lich-su-cong-anh-bay.jpg).
18. Form vụ gợi ý 01/12 – 30/11. Ảnh [06](dung-thu/06-vu-mua.jpg).
19. Nhật ký mở ở tháng hiện tại; đầu tháng sẽ trống trơn, phải lùi tháng. Ở Lịch, xem tháng 11 mà ô ngày bên dưới vẫn ghi "T2, 14/12". Ảnh [42](dung-thu/42-nhat-ky-thang-11.jpg), [37](dung-thu/37-lich-dot-hoa.jpg).
20. Form ca làm không hỏi đã trả công chưa; mọi công đều thành nợ, trả xong phải vào Nhân công ghi thêm một lần.
21. Một đợt bón trải qua mốc đầu vụ (31/03 sang 01/04) bị chia đôi giữa hai vụ, làm Lô 3 trông tốn hơn trong Vụ 2026–2027. Đây là đúng theo ngày, nhưng người dùng dễ hiểu lầm.

## Thiếu cho người trồng tiêu

- **Thu hoạch và bán:** số ký tiêu tươi, tiêu khô, giá bán, người mua, tiền còn thiếu của thương lái; từ đó ra lời lỗ và giá thành mỗi ký.
- **Trụ:** đếm theo trụ, ghi trụ chết, trụ trồng dặm (rất hay gặp với bệnh chết nhanh, chết chậm).
- **Nước tưới:** số giờ chạy máy, dầu hoặc điện mỗi lần tưới mùa khô.
- **Cẩm nang tiêu dày hơn:** mùa khô tưới, xiết nước kích hoa, bệnh chết nhanh, tuyến trùng, rệp sáp gốc.

## Đề xuất, làm trước cái nào

1. Sửa lỗi đổi trang ở Nhập từ Excel (đoán lại loại mỗi khi đổi trang) và thêm cảnh báo khi nhập lại file đã nhập.
2. Báo "Có bản mới, bấm để cập nhật" khi `sw.js` có bản mới.
3. Thêm phần Thu hoạch và bán, để có lời lỗ cả vụ.
4. Kế hoạch: gợi ý chi phí dự kiến từ vụ trước.
5. Theo cây trồng của vườn: mở đúng tab Cẩm nang, đặt mặc định lô mới, số ngày đợt hoa, chữ "trụ".
6. Đặt ngưỡng sắp hết mặc định cho vật tư nhập từ file; chia ca "Cả vườn" cho các lô theo số trụ.

## Chưa thử

- **Đồng bộ Google Sheets:** cần Apps Script trên tài khoản Google của người dùng.
- **Mở file sao lưu:** không thử vì sẽ ghi đè dữ liệu. Tải file sao lưu thì có tải về, nhưng chưa mở file ra kiểm nội dung.
- **Gửi thật lên Facebook, Zalo, Claude, Gemini, Google:** chỉ mở hộp xem trước câu hỏi, không bấm gửi, không chép.
- **Thời tiết:** cần vị trí vườn, không cấp.
- **Ảnh vật tư, ảnh hoá đơn, ảnh ca làm.**
- **Chạy không mạng, cài lên màn hình chính, điện thoại thật.**
- **Chế độ nhóm:** chưa có trên bản thử.
- **`npm run e2e` (Playwright):** không chạy được trong máy thử.
