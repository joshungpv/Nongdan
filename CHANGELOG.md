# Các bản Nongdan

Mỗi bản ghi những gì thêm và sửa. Cách đổi số phiên bản ở [docs/PHAT-TRIEN.md](docs/PHAT-TRIEN.md#ra-bản-mới).

## 1.1.0 (16/12/2026)

**Chụp ảnh hỏi sâu bệnh**
- Nút mới ở Hôm nay, Cẩm nang và hộp Hỏi: chụp lá, thân và gốc, rễ, trái (tối đa 4 ảnh), ghi điều mình thấy.
- App soạn câu hỏi kèm cây, lô, tuổi cây, thời tiết 7 ngày qua, lần phun và bón gần nhất trong nhật ký. Với tiêu, câu hỏi nhắc kiểm tra gốc và rễ (chết nhanh, chết chậm, tuyến trùng).
- Gửi ảnh và câu hỏi sang Claude hoặc Gemini qua bảng chia sẻ của máy. Máy không gửi được ảnh thì app chép câu hỏi để dán, ảnh thêm bằng dấu +.
- Ảnh được lưu vào nhật ký của lô. Ghi rõ câu trả lời chỉ là gợi ý, hỏi khuyến nông hoặc đại lý trước khi phun thuốc.
- Trang Dữ liệu của bạn ghi thêm khi nào ảnh rời máy.

## 1.0.0 (16/12/2026)

Bản đầu tiên, chạy tại https://joshungpv.github.io/Nongdan/

**Ghi chép mỗi ngày**
- Ca làm: tưới, bón, phun, cắt cành, làm cỏ, thu hoạch, kèm lô, thời tiết, ảnh, ghi chú. Công thức pha theo bình, app tự tính lượng dùng và trừ kho.
- Kho: nhập hàng nhiều món một lần, ảnh nhãn và hoá đơn, kiểm kho, giá nhập trung bình, báo sắp hết.
- Đại lý: mua chịu, trả một phần, trả nợ dần.
- Nhân công: tiền công theo công hoặc theo ký hái, lần trả, còn nợ ai bao nhiêu.
- Chi phí theo tuần, tháng, vụ, theo lô và mặt hàng.
- Lịch, nhắc việc, đợt ra hoa, kế hoạch cả năm có mẫu cho cà phê, tiêu, sầu riêng. Chưa có kế hoạch thì Hôm nay gợi ý lập theo mẫu.
- Ca dùng nhiều hơn số trong kho thì báo ngay khi gõ số lượng và hỏi lại trước khi lưu. Tiền mỗi dòng vật tư đổi ngay khi gõ, gõ xong bấm Lưu ca làm một lần là lưu. Vườn chỉ có một lô thì ca mới chọn sẵn lô đó.
- Ô tiền tự thêm dấu chấm hàng nghìn khi gõ. Đổi loại mặt hàng thì đơn vị đổi theo (phân kg, thuốc chai, vật tư cái).

**Thu hoạch và bán**
- Ghi số ký hái từng lô, phơi tươi ra khô, từng lần bán và người mua trả thêm.
- Lời lỗ cả vụ và từng loại cây, giá thành mỗi ký, ước lời lỗ từng lô, kg/trụ, hàng còn trong nhà, người mua còn nợ.
- Giá thành mỗi ký khô chỉ lấy phần chi phí ứng với hàng tươi đã phơi; chi phí Cả vườn chia cho các lô theo số trụ (cây). Ca chọn nhiều lô cũng chia theo số trụ; có lô chưa ghi số trụ thì chia đều. Chi từng lô đã gồm phần chi phí chung. Chi mỗi trụ dưới 100.000 đ ghi đủ số (1.700 đ/trụ). Lời lỗ từng lô ghi là ước tính vì tính cả số ký chưa bán. Vụ mới gợi ý theo cây: tiêu từ tháng 5 tới tháng 4 năm sau, cà phê trọn năm.
- Mẻ phơi chung nhiều lô chia theo số ký tươi mỗi lô. Ca hái trả theo ký tự ghi vào Thu hoạch.

**Nhập, xuất, đồng bộ**
- Nhập sổ cũ từ Excel, CSV, Google Sheets: tự đoán cột, xem trước, báo trùng, ghép tên lô trong file vào lô đang có (hai lô ghép vào một lô chỉ ghi một lần), huỷ được cả lần nhập.
- Xuất sổ vườn ra Excel, nhập lại ra đúng số liệu.
- Đồng bộ Google Sheets của chính người dùng, app tự tạo mã bí mật. Sao lưu và mở lại file.

**Hỏi và chia sẻ**
- Cẩm nang theo cây, Sổ tay của vườn.
- Hỏi Google, Claude, Gemini với câu hỏi soạn sẵn, không cần khoá API.
- Soạn bài hỏi nhóm Facebook, Zalo, tự bỏ thông tin riêng.
- Chế độ nhóm: so giá vật tư và chi phí mỗi cây với bà con, chỉ hiện số gộp khi đủ 3 nhà.

**Dữ liệu cá nhân**
- Trang Dữ liệu của bạn: tóm tắt ngắn ở đầu trang, phần chi tiết gập lại; dữ liệu nằm ở đâu, khi nào rời máy, cách xoá, những gì đang bật.
- Chế độ nhóm: lời đồng ý rõ ràng với ô Tôi đồng ý không đánh sẵn; app và bảng tính nhóm ghi lúc đồng ý; bảng tính không nhận số liệu khi chưa đồng ý.
- Vị trí vườn: ghi rõ chỉ để lấy thời tiết, làm tròn còn khoảng 1 km, nút Xoá vị trí.
- Xoá toàn bộ dữ liệu xoá cả tên vườn, vị trí, đường dẫn đồng bộ, nhóm và cách ghép cột trên máy.

**Nền móng**
- Chạy không mạng, dữ liệu nằm trên máy, không có máy chủ.
- Tự nâng dữ liệu cũ khi app đổi, báo có bản mới (vừa mở app thì tự tải lại), nhật ký lỗi gửi qua Zalo.
- Lời nhắc khi điền thiếu hiện ngay trên biểu mẫu đang mở.
- iPhone: ô ngày, giờ không còn tràn sang ô bên cạnh; Nhật ký chọn tháng bằng danh sách "Tháng 12/2026".
- Kiểm tra tự động (ESLint, kiểu, 124 test) chạy cho mỗi PR.
