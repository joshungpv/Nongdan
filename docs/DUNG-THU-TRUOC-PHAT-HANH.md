# Dùng thử theo vai trước mỗi lần Phát hành

Bài kiểm tra tự động (`npm run check` và các phần trên GitHub) bắt được lỗi tính toán, lỗi luồng bấm, lỗi đồng bộ hai máy, chữ "trụ" sai cây. Chúng không thấy được chỗ **khó dùng**: không biết bấm gì tiếp, chữ khó hiểu, việc nằm sai chỗ. Các lượt dùng thử tháng 12/2026 cho thấy loại này chiếm khoảng một phần ba số chỗ cần sửa. Vì vậy mỗi bản trước khi bấm Phát hành có ít nhất **một lượt dùng thử theo vai** trên đúng bản sắp phát hành.

## Khi nào

1. Mọi PR của bản đã gộp vào `main`, các phần kiểm tra trên GitHub đều xanh.
2. Mở link GitHub Pages (bản trên `main`) trên điện thoại, hoặc nhờ Claude đóng vai.
3. Dùng thử xong, ghi kết quả (mục dưới), sửa chỗ nặng nếu có, rồi mới bấm **Actions › Phát hành › Run workflow** và đánh dấu ô "Đã dùng thử theo vai".

Bản chỉ sửa một lỗi nhỏ (số cuối, VD 2.1.2) thì một vai là đủ. Bản thêm tính năng (số giữa) thì chọn ít nhất hai vai, trong đó có vai dùng đúng tính năng mới.

## Các vai

Chọn vai gần với phần đã đổi trong bản. Mỗi vai đi hết một vòng việc thật, bấm như bà con bấm, không gọi thẳng vào mã.

| Vai | Ai | Đi qua | Hay vỡ ở đâu |
|---|---|---|---|
| Người mới | Anh Năm, 1 vườn 2 lô tiêu, lần đầu mở app | Màn chào › Bắt đầu › thêm lô › Sơ đồ trụ › đặt vụ › kế hoạch mẫu › nhập kho › ghi ca | Không biết bấm gì tiếp, chữ khó hiểu |
| Tiêu 3 mảnh | Anh Tư, không tài khoản | Thêm 3 mảnh › ghi ca từng mảnh và Cả vườn › thu hoạch từng mảnh › phơi › bán › xem lời lỗ từng mảnh | Số ký, chi phí về sai mảnh; hai màn ra hai số |
| Cà phê xen tiêu | Cô Sáu | Vụ cà phê › ca Cả vườn › hái cà phê và tiêu › chi phí, giá thành mỗi ký | Vụ cắt đôi mùa hái; chi phí chung dồn một lô |
| Sầu riêng | Chú Bảy, 2 lô | Đợt hoa trong Lịch › kế hoạch mẫu › ca phun theo công thức › thu, bán tươi | Gọi cây là trụ; kế hoạch không theo đợt hoa |
| Vợ chồng hai máy | Chị Na, có tài khoản | Xem vườn mẫu › thêm lô › tạo tài khoản › đăng nhập máy thứ hai › cùng sửa khi mất mạng › đổi mật khẩu | Mất sổ khi tạo tài khoản; mất bản sửa; đăng xuất im lặng |
| Điện thoại nhỏ | Máy 320 px, chữ to | Mọi màn, các hộp nhập, thanh dưới | Chữ bị cắt, nút xuống hai dòng |

## Soát mỗi lượt

- [ ] Không mất dữ liệu: tải lại trang, đóng mở app, xoá vườn mẫu, đăng nhập, đăng xuất.
- [ ] Số tiền, số ký khớp nhau giữa Hôm nay, Chi phí, Thu hoạch & bán, Nhân công, Kho; khớp tính tay.
- [ ] Chữ đúng cây (trụ cho tiêu, cây cho cây khác), không còn chữ kỹ thuật.
- [ ] Ở mỗi màn, người mới biết bấm gì tiếp.
- [ ] Không có thông báo lỗi lạ, không treo "Đang mở…".
- [ ] Chụp ảnh chỗ vướng, ghi cách làm lại được.

## Ghi kết quả

Chép `docs/dung-thu-ban/MAU.md` thành `docs/dung-thu-ban/<số bản>.md` (VD `2.2.0.md`), điền vai đã thử, chỗ vướng, mức nặng, và kết quả:

- **Đạt:** không có chỗ nặng (mất dữ liệu, số sai). Chỗ nhỏ ghi lại để làm ở bản sau.
- **Chưa đạt:** có chỗ nặng. Sửa, gộp, dùng thử lại phần đó rồi mới phát hành.

Mỗi chỗ vướng sửa xong nên có thêm một bài kiểm tra tự động, để lượt sau không phải tìm lại.

## Phần của người phát hành

Bài kiểm tra chạy tự động, nhưng lượt dùng thử và nút Phát hành là việc của người phát hành: tự dùng thử trên điện thoại hoặc nhờ Claude đóng vai, đọc kết quả, quyết định đạt hay chưa, rồi bấm Phát hành và đánh dấu ô xác nhận. Nút Phát hành không chạy nếu ô đó chưa được đánh dấu.
