# Hướng dẫn chi tiết Nongdan

Bản đầy đủ của mục "App làm được gì" trong [README](../README.md), kèm cách nhập sổ cũ, đồng bộ Google Sheets và lập nhóm.

## Từng tính năng

- **Ghi việc mỗi ngày:** thêm ca làm (tưới, bón, phun, cắt cành, làm cỏ, thu hoạch) kèm lô, thời tiết, hình ảnh, ghi chú. Bấm một việc ở màn hình Hôm nay là mở sẵn biểu mẫu.
- **Công thức pha:** lưu cách pha cho một bình, một phuy hay 100 cây. Khi ghi ca, chọn công thức và số bình, app tự tính lượng dùng và trừ kho.
- **Kho:** nhập hàng nhiều món trong một lần, chụp ảnh nhãn sản phẩm và ảnh hoá đơn, tồn đầu, kiểm kho, giá bình quân của hàng đang còn trong kho, báo khi sắp hết.
- **Đại lý:** ghi mua chịu hoặc trả một phần, trả nợ dần, biết còn nợ đại lý nào bao nhiêu.
- **Nhân công:** tính tiền công theo ca, ghi lần trả, biết còn nợ ai bao nhiêu.
- **Thu hoạch & bán:** ghi số ký hái ở từng lô, từng lần bán (số ký, giá, người mua, tiền đã nhận). App tính lời lỗ cả vụ và riêng từng loại cây (chi phí lô tiêu không tính vào cà phê), giá thành mỗi ký, ước lời lỗ từng lô, nông sản còn trong nhà và người mua còn nợ bao nhiêu (trừ cả lần trả thêm). Chọn lô cà phê thì nông sản tự là Cà phê tươi, lần sau app nhớ lô và nông sản vừa ghi. Nút **Thu hoạch** ở Hôm nay mở thẳng phần ghi số ký, kèm ghi luôn ca công hái.
- **Phơi tươi ra khô:** bấm **Phơi xong**, ghi bao nhiêu ký tươi ra bao nhiêu ký khô (như tiêu tươi ra tiêu khô, cà phê tươi ra cà phê nhân). App trừ tươi trong nhà, cộng khô, cho biết tỉ lệ, tính kg/trụ của từng lô theo khô. Giữa mùa hái, giá thành mỗi ký chỉ tính chi phí các lô đã hái.
- **Người hái trả theo ký:** trong ca làm, chọn **+ Người mới…** để thêm người hái ngay tại chỗ, đổi **công** sang **ký** để trả theo số ký hái. Số ký người hái cân được tự ghi luôn vào Thu hoạch (trừ khi hôm đó, lô đó đã ghi thu hoạch rồi). Trong mùa hái, Hôm nay có thẻ **Mùa hái** cho biết đã hái bao nhiêu, còn bao nhiêu trong nhà và người mua nào còn nợ.
- **Gọi đúng tên:** lô tiêu đếm bằng **trụ**, lô mới chọn sẵn cây chính của vườn, Cẩm nang mở đúng cây của vườn (tiêu có thêm mùa khô, trồng dặm thay trụ, phơi và cất giữ). Số tiền điền sẵn có dấu chấm (600.000).
- **Gõ số kiểu quen:** `1.300` là một nghìn ba trăm, `1,5` là một rưỡi, `50tr`, `1,5 triệu`, `1tr2`, `500k`, `2 tấn` đều hiểu đúng.
- **Báo có bản mới:** bản mới tới ngay lúc vừa mở app thì app tự tải lại. Đang dùng dở thì màn hình hiện dòng "Có bản mới của Nongdan" và nút Tải lại.
- **Chi phí:** theo tuần, tháng, vụ; chia theo phân bón, thuốc, vật tư, nhân công, khác; theo lô và theo mặt hàng. Xem "theo lúc dùng" hoặc "theo tiền đã chi".
- **Lịch:** lịch tháng, nhắc việc (lặp lại được), đợt ra hoa, tuổi trái, ngày thu dự kiến, các việc đã lên lịch.
- **Kế hoạch:** lên lịch việc trước (ngày, lô, loại việc, vật tư và tiền công dự kiến). Đến ngày, việc hiện ở Hôm nay, bấm **Làm** là ra ca làm điền sẵn. Xem cả năm theo từng tháng, lập nhanh kế hoạch cả năm từ mẫu cho cà phê, tiêu, sầu riêng, và so chi phí dự kiến với chi phí thực tế từng tháng.
- **Thời tiết:** nhiệt độ, lượng mưa 7 ngày qua và 7 ngày tới tại vườn, lịch tưới. Vị trí vườn chỉ dùng để lấy thời tiết: app lưu trên máy, làm tròn còn khoảng 1 km, gửi cho Open-Meteo mỗi lần tải. Nút **Xoá vị trí** xoá vị trí và thời tiết đã lưu.
- **Cẩm nang:** các giai đoạn chăm sóc sầu riêng, cà phê, tiêu. Sửa được theo kinh nghiệm vườn mình.
- **Hỏi Google, Claude, Gemini:** ở cẩm nang, ca làm và việc dự kiến có nút hỏi với câu hỏi điền sẵn theo cây, giai đoạn, tháng, loại việc và vật tư. Google mở trang tìm kiếm. Với Claude và Gemini, app soạn câu hỏi kèm thông tin vườn mà người dùng chọn (cây, giai đoạn, lô, việc làm gần đây, kho), chép vào máy rồi mở app để họ dán và gửi bằng tài khoản của mình. Không cần khoá API, app không tự gửi gì đi.
- **Chụp ảnh hỏi sâu bệnh:** nút ở Hôm nay, Cẩm nang và hộp Hỏi. Chọn lô, đánh dấu chỗ đã chụp (lá, thân và gốc, rễ, trái), chụp hoặc chọn tối đa 4 ảnh, ghi điều mình thấy, thấy từ khi nào, bao nhiêu cây bị. App soạn câu hỏi kèm cây, lô, số cây, tuổi cây, thời tiết 7 ngày qua, lần phun và lần bón gần nhất trong nhật ký, và dặn câu trả lời chỉ là gợi ý (nêu vài nguyên nhân có thể, cách tự kiểm tra ở vườn, việc làm trước khi dùng thuốc; với tiêu nhắc kiểm tra gốc và rễ). Bấm **Gửi ảnh và câu hỏi cho Claude, Gemini** để mở bảng chia sẻ của máy và chọn Claude hoặc Gemini. Máy không gửi được ảnh thì app chép câu hỏi, bạn dán vào Claude hoặc Gemini rồi bấm dấu + để thêm ảnh. Ảnh được lưu vào nhật ký của lô (một ca Việc khác kèm ghi chú). Câu trả lời chỉ là gợi ý, chưa phải chẩn đoán: hỏi cán bộ khuyến nông hoặc đại lý trước khi phun thuốc.
- **Sổ tay của vườn:** lưu điều đọc được hay hỏi được (tiêu đề, tóm tắt, đường link) vào cẩm nang theo cây và lô, tìm được không cần mạng, có trong sao lưu và đồng bộ.
- **Hỏi trong nhóm Facebook, Zalo:** từ nút hỏi ở cẩm nang, ca làm, kế hoạch, app soạn sẵn bài hỏi (cây, tuổi cây, giai đoạn, việc đang làm, tháng) kèm ảnh ca làm. App tự bỏ tên lô, tên vườn, tên người làm, đại lý, số tiền và số điện thoại, cho xem đúng chữ và ảnh sẽ chia sẻ, nhắc nếu người dùng gõ lại thông tin riêng. Bấm Chia sẻ để chọn Facebook, Zalo, Messenger rồi tự chọn nhóm và đăng. Lưu được link các nhóm hay vào ("Nhóm hỏi đáp của tôi"), mở nhóm một lần bấm, tìm bài cũ trên Facebook hay trong nhóm với từ khoá điền sẵn, và lưu link bài hay vào Sổ tay. Không đăng nhập Facebook, app không tự đăng gì.
- **Nhập từ Excel, Google Sheets:** đưa sổ ghi chép cũ (ca làm, nhập hàng, chi phí khác) từ file Excel .xlsx, CSV hay các ô dán từ bảng tính. App tự đoán dòng tiêu đề và cột (ngày, việc, lô, mặt hàng, số lượng, đơn giá, thành tiền, công…), đọc được ngày kiểu 05/11/2026 và tiền kiểu 1.250.000, 450.000đ, 300k, 1,2tr. Xem trước từng dòng, dòng tổng và dòng thiếu ngày được bỏ qua kèm lý do. Tên lô, vật tư, người làm, đại lý chưa có thì hỏi trước khi tạo. Lưu được cách ghép cột để lần sau tự dùng. Có file Excel mẫu để tải, và huỷ được cả một lần nhập. File đọc ngay trên máy, không gửi đi đâu. File nhiều trang thì nhập xong một trang app mở luôn trang kế. Cột Đã trả đọc theo từng dòng (để trống là trả đủ món đó), xem trước ghi rõ còn nợ đại lý bao nhiêu và báo trước món nào làm kho bị âm. File có trang danh sách lô (tên lô, cây trồng, số trụ, số hàng, số trụ mỗi hàng, năm trồng) thì app nhập trang đó trước: tạo lô kèm số trụ và sơ đồ, lô đã có thì chỉ điền phần còn trống. Lô mới tạo từ sổ ca làm thì app hỏi cây trồng (đoán sẵn theo chữ trong file, VD "Hái tiêu" là tiêu) và nhắc nhập số trụ ngay sau khi nhập.
- **Xuất ra Excel:** ở màn Nhập từ Excel hay Cài đặt, tải sổ vườn về thành file .xlsx để xem, in, gửi người khác. Trang Ca làm, Nhập hàng, Chi phí khác đúng cột của file mẫu nên nhập lại được; trang Thu hoạch và bán, Trả tiền để xem. Ca hái trả theo ký có cột Trả theo ghi "ký", nhập lại thì giữ số ký hái và tự ghi lại thu hoạch. Nhập file có trang Thu hoạch thì app báo trang đó chưa nhập được. Lô mới hái một phần thì trang Thu hoạch ghi "Đang hái dở" thay vì báo lỗ. Nhập lại file xuất thì app đọc trang Trả tiền nên nợ công, nợ đại lý giữ đúng; mục giống hệt dữ liệu đã có thì app báo và bỏ qua.
- **Nhóm (tổ hợp tác, hợp tác xã, bà con cùng xã):** trưởng nhóm lập một Google Sheet chung bằng `apps-script/Nhom.gs` rồi gửi lời mời qua Zalo. Mỗi nhà dán lời mời để vào nhóm, xem trước và tự chọn phần gửi: giá một đơn vị của các món đã mua trong 6 tháng, và chi phí 12 tháng theo loại cây kèm số cây. Cả nhóm thấy giá vật tư thấp nhất, giữa, cao nhất; chi phí mỗi cây của nhóm so với nhà mình; và báo sâu bệnh 30 ngày qua. Không gửi tên lô, người làm, đại lý, nợ, ghi chú hay ảnh. Các nhà khác chỉ thấy số gộp, một món hay một loại cây phải đủ 3 nhà mới hiện; trưởng nhóm thấy từng dòng kèm tên hiển thị. Trước khi vào nhóm, mỗi nhà đọc số liệu dùng để làm gì, ai thấy gì, nằm ở đâu (Google Sheet của trưởng nhóm, máy chủ Google ở nước ngoài) và cách rút lại, rồi tự đánh dấu ô **Tôi đồng ý** (ô không đánh sẵn). App và bảng tính nhóm ghi lại lúc đồng ý. Rời nhóm thì dòng của nhà mình bị xoá khỏi bảng tính nhóm.
- **Dữ liệu của bạn:** trang nói dữ liệu nằm ở đâu, khi nào rời máy và cách xoá, kèm những gì đang bật trên máy (đồng bộ, nhóm, vị trí vườn). Nội dung giống mục [Dữ liệu của bạn](../README.md#dữ-liệu-của-bạn) trong README.

## Nhập sổ đang ghi trên Google Sheets

Có hai cách, đều ở mục **Nhập từ Excel** (Mục khác › Nhập từ Excel, hoặc Cài đặt):

1. **Tải về rồi nhập:** trên Google Sheets bấm Tệp › Tải xuống › Microsoft Excel (.xlsx), hoặc .csv để lấy riêng trang đang mở. Trên điện thoại: dấu ba chấm › Chia sẻ và xuất › Lưu dưới dạng › Excel. Rồi bấm "Chọn file trên máy" và chọn file vừa tải.
2. **Dán từ bảng tính:** bôi đen các ô (lấy cả dòng tiêu đề), sao chép, dán vào ô "Dán từ bảng tính" rồi bấm "Dùng chữ đã dán". Các bước ghép cột, xem trước và cách ghép đã lưu giống như với file.

## Đồng bộ Google Sheets

Mã Apps Script ở `apps-script/Code.gs`. Người dùng không phải sửa dòng mã nào: trong app bấm **Đồng bộ › Chép mã Apps Script**, dán vào Google Sheet mới (Tiện ích mở rộng › Apps Script), triển khai thành ứng dụng web (Người có quyền truy cập: Bất kỳ ai), rồi dán đường dẫn `/exec` vào app và bấm **Kết nối**. App tự tạo mã bí mật; bảng tính giữ mã của máy đầu tiên kết nối (trong Thuộc tính tập lệnh), máy khác sai mã thì không đọc hay ghi được. Bảng tính ghi đường dẫn, mã và một link mở nhanh vào tab **Kết nối Nongdan**. Không có khoá hay mã bí mật nào nằm trong repo này.

Người đã cài bản cũ (tự đặt `MA_BI_MAT`): bản cũ vẫn chạy như trước. Khi muốn dùng bản mới, dán đè `Code.gs` mới rồi vào **Triển khai › Quản lý triển khai › sửa › Phiên bản: Phiên bản mới › Triển khai** để giữ nguyên đường dẫn. Lần đồng bộ kế tiếp, bảng tính nhận lại đúng mã đang lưu trong app. Ai muốn giữ mã tự đặt thì điền lại vào dòng `MA_BI_MAT` trước khi triển khai. Khi `Code.gs` có bảng mới (như Thu hoạch và bán), người đã cài cũng làm như vậy thì phần mới mới được lưu lên Google Sheets.

Khi đổi điện thoại hay trình duyệt: mở bảng tính trên máy mới, vào tab **Kết nối Nongdan**, bấm link ở dòng 4. Nongdan mở ra, hỏi lại rồi lấy dữ liệu về. Hoặc trong app bấm **Đồng bộ › Đã có bảng tính từ máy cũ?** và dán đường dẫn với mã bí mật. Ảnh (ảnh ca làm, ảnh sản phẩm, ảnh hoá đơn) chỉ nằm trên máy đã chụp, không đi theo đồng bộ và file sao lưu.

## Lập nhóm cho bà con

Trưởng nhóm làm một lần trên máy tính: tạo Google Sheet mới, mở Tiện ích mở rộng › Apps Script, dán `apps-script/Nhom.gs`, đổi `MA_NHOM` (ít nhất 6 ký tự) và `TEN_NHOM`, rồi triển khai thành ứng dụng web (Thực thi với tư cách: Tôi; Người có quyền truy cập: Bất kỳ ai). Trong Nongdan vào mục **Nhóm › Vào nhóm**, dán đường dẫn `/exec` và mã nhóm, rồi bấm **Mời người khác** để gửi lời mời qua Zalo. Bảng tính nằm trong Google Drive của trưởng nhóm, không có máy chủ nào khác. Số nhà tối thiểu để hiện số gộp đặt ở `IT_NHAT` trong `Nhom.gs`.

Mỗi nhà phải đánh dấu **Tôi đồng ý** trong app trước khi gửi; bảng tính không nhận số liệu của nhà chưa đồng ý. Trang **Thành viên** ghi lúc mỗi nhà đồng ý (cột `dongY`) và phiên bản lời đồng ý (cột `banDongY`). Trưởng nhóm đang giữ số liệu của các nhà, nên:

- Chỉ dùng bảng tính cho nhóm, không chia sẻ cho người ngoài.
- Nhà nào xin xoá mà không tự bấm Rời nhóm được thì xoá các dòng có mã (cột `ma`) của nhà đó ở mọi trang.
- Nhóm thôi hoạt động thì xoá bảng tính.

Bảng tính lập từ bản trước 1.0.0: dán đè `Nhom.gs` mới rồi vào **Triển khai › Quản lý triển khai › sửa › Phiên bản: Phiên bản mới › Triển khai** để giữ đường dẫn. Bảng tính tự thêm hai cột mới ở trang Thành viên. Các nhà mở app bản mới sẽ được hỏi đồng ý ở lần gửi kế tiếp.

## Ghi chú

- Thời tiết lấy từ [Open-Meteo](https://open-meteo.com). Gói miễn phí của Open-Meteo dành cho dùng phi thương mại; nếu bán app, cần xem lại điều khoản của họ.
- Số ngày từ ra hoa tới thu hoạch chỉ là số gợi ý ban đầu, người dùng sửa theo giống và vườn.
