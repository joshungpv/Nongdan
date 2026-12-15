<p align="center">
  <img src="icons/logo.svg" alt="Logo Nongdan" width="140" height="140">
</p>

<h1 align="center">Nongdan</h1>

<p align="center">
  <strong>Nhật ký canh tác số cho nhà vườn.</strong><br>
  Theo dõi từng ca làm, kho phân thuốc và chi phí, dữ liệu lưu an toàn ngay trên thiết bị.
</p>

<p align="center">
  <a href="https://joshungpv.github.io/Nongdan/"><img src="https://img.shields.io/badge/M%E1%BB%9F_app-joshungpv.github.io%2FNongdan-2e7d32" alt="Mở app"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Gi%E1%BA%A5y_ph%C3%A9p-MIT-0E2A22" alt="Giấy phép MIT"></a>
  <img src="https://img.shields.io/badge/Ch%E1%BA%A1y_offline-PWA-5a8f29" alt="Chạy offline, PWA">
</p>

Ghi việc hằng ngày, tự cộng chi phí theo tuần, tháng, vụ. Hiện làm kỹ nhất cho cà phê, tiêu và sầu riêng.

Mở app: https://joshungpv.github.io/Nongdan/

![Nongdan trên máy tính](docs/anh/0-may-tinh.png)

## Bắt đầu trong 4 bước

1. Mở link app bằng Chrome (Android) hoặc Safari (iPhone), rồi thêm vào màn hình chính (xem mục Cài lên điện thoại).
2. Ở màn hình chào, bấm **Xem thử với vườn mẫu** để bấm thử, hoặc **Bắt đầu: thêm vườn, lô** để nhập vườn thật. Đổi máy thì bấm **Lấy dữ liệu từ Google Sheets**, hoặc **Mở file sao lưu** nếu đã tải file từ máy cũ.
3. Mỗi ngày bấm nút **+ Thêm ca** màu đỏ để ghi ca làm.
4. Bấm **Đồng bộ** để cất dữ liệu lên Google Sheets của mình.

## Hình ảnh

Ảnh chụp từ vườn mẫu có sẵn trong app.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/anh/1-man-hinh-chao.png" alt="Màn hình chào"><br><b>Màn hình chào:</b> thử vườn mẫu, bắt đầu vườn mới, hoặc lấy dữ liệu cũ từ Google Sheets hay file sao lưu.</td>
<td width="50%" valign="top"><img src="docs/anh/2-hom-nay.png" alt="Hôm nay"><br><b>Hôm nay:</b> việc cần làm, hàng sắp hết, tiền công còn nợ, thời tiết ở vườn.</td>
</tr>
<tr>
<td colspan="2" valign="top"><img src="docs/anh/3-ghi-ca-lam.png" alt="Ghi ca làm"><br><b>Ghi ca làm:</b> chọn việc, lô, công thức pha và số bình. App tự tính lượng thuốc, tiền vật tư, tiền công, và trừ kho.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/4-kho.png" alt="Kho"><br><b>Kho:</b> tồn từng món, giá nhập trung bình, báo khi sắp hết. Nhập hàng, kiểm kho ngay tại đây.</td>
<td valign="top"><img src="docs/anh/5-chi-phi.png" alt="Chi phí"><br><b>Chi phí:</b> theo tuần, tháng, vụ; chia theo phân bón, thuốc, vật tư, nhân công.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/6-nhan-cong.png" alt="Nhân công"><br><b>Nhân công:</b> số công, giá công, còn nợ ai bao nhiêu. Bấm vào tên để ghi lần trả.</td>
<td valign="top"><img src="docs/anh/7-lich.png" alt="Lịch"><br><b>Lịch:</b> nhắc việc, đợt ra hoa, tuổi trái và ngày thu dự kiến.</td>
</tr>
<tr>
<td valign="top"><img src="docs/anh/8-dong-bo.png" alt="Đồng bộ Google Sheets"><br><b>Đồng bộ:</b> đưa dữ liệu lên Google Sheets của mình, lấy về khi đổi máy. Có thể bật tự đồng bộ.</td>
<td></td>
</tr>
</table>

## App làm được gì

- **Ghi việc mỗi ngày:** thêm ca làm (tưới, bón, phun, cắt cành, làm cỏ, thu hoạch) kèm lô, thời tiết, hình ảnh, ghi chú. Bấm một việc ở màn hình Hôm nay là mở sẵn biểu mẫu.
- **Công thức pha:** lưu cách pha cho một bình, một phuy hay 100 cây. Khi ghi ca, chọn công thức và số bình, app tự tính lượng dùng và trừ kho.
- **Kho:** nhập hàng nhiều món trong một lần, chụp ảnh nhãn sản phẩm và ảnh hoá đơn, tồn đầu, kiểm kho, giá nhập trung bình, báo khi sắp hết.
- **Đại lý:** ghi mua chịu hoặc trả một phần, trả nợ dần, biết còn nợ đại lý nào bao nhiêu.
- **Nhân công:** tính tiền công theo ca, ghi lần trả, biết còn nợ ai bao nhiêu.
- **Thu hoạch & bán:** ghi số ký hái ở từng lô, từng lần bán (số ký, giá, người mua, tiền đã nhận). App tính lời lỗ cả vụ và riêng từng loại cây (chi phí lô tiêu không tính vào cà phê), giá thành mỗi ký, ước lời lỗ từng lô, nông sản còn trong nhà và người mua còn nợ bao nhiêu (trừ cả lần trả thêm). Chọn lô cà phê thì nông sản tự là Cà phê tươi, lần sau app nhớ lô và nông sản vừa ghi. Nút **Thu hoạch** ở Hôm nay mở thẳng phần ghi số ký, kèm ghi luôn ca công hái.
- **Phơi tươi ra khô:** bấm **Phơi xong**, ghi bao nhiêu ký tươi ra bao nhiêu ký khô (như tiêu tươi ra tiêu khô, cà phê tươi ra cà phê nhân). App trừ tươi trong nhà, cộng khô, cho biết tỉ lệ, tính kg/trụ của từng lô theo khô. Giữa mùa hái, giá thành mỗi ký chỉ tính chi phí các lô đã hái.
- **Người hái trả theo ký:** trong ca làm, chọn **+ Người mới…** để thêm người hái ngay tại chỗ, đổi **công** sang **ký** để trả theo số ký hái. Số ký người hái cân được tự ghi luôn vào Thu hoạch (trừ khi hôm đó, lô đó đã ghi thu hoạch rồi). Trong mùa hái, Hôm nay có thẻ **Mùa hái** cho biết đã hái bao nhiêu, còn bao nhiêu trong nhà và người mua nào còn nợ.
- **Gọi đúng tên:** lô tiêu đếm bằng **trụ**, lô mới chọn sẵn cây chính của vườn, Cẩm nang mở đúng cây của vườn (tiêu có thêm mùa khô, trồng dặm thay trụ, phơi và cất giữ). Số tiền điền sẵn có dấu chấm (600.000).
- **Gõ số kiểu quen:** `1.300` là một nghìn ba trăm, `1,5` là một rưỡi, `50tr`, `1,5 triệu`, `1tr2`, `500k`, `2 tấn` đều hiểu đúng.
- **Báo có bản mới:** khi app vừa có bản mới, màn hình hiện dòng "Có bản mới của Nongdan" và nút Tải lại.
- **Chi phí:** theo tuần, tháng, vụ; chia theo phân bón, thuốc, vật tư, nhân công, khác; theo lô và theo mặt hàng. Xem "theo lúc dùng" hoặc "theo tiền đã chi".
- **Lịch:** lịch tháng, nhắc việc (lặp lại được), đợt ra hoa, tuổi trái, ngày thu dự kiến, các việc đã lên lịch.
- **Kế hoạch:** lên lịch việc trước (ngày, lô, loại việc, vật tư và tiền công dự kiến). Đến ngày, việc hiện ở Hôm nay, bấm **Làm** là ra ca làm điền sẵn. Xem cả năm theo từng tháng, lập nhanh kế hoạch cả năm từ mẫu cho cà phê, tiêu, sầu riêng, và so chi phí dự kiến với chi phí thực tế từng tháng.
- **Thời tiết:** nhiệt độ, lượng mưa 7 ngày qua và 7 ngày tới tại vườn, lịch tưới.
- **Cẩm nang:** các giai đoạn chăm sóc sầu riêng, cà phê, tiêu. Sửa được theo kinh nghiệm vườn mình.
- **Hỏi Google, Claude, Gemini:** ở cẩm nang, ca làm và việc dự kiến có nút hỏi với câu hỏi điền sẵn theo cây, giai đoạn, tháng, loại việc và vật tư. Google mở trang tìm kiếm. Với Claude và Gemini, app soạn câu hỏi kèm thông tin vườn mà người dùng chọn (cây, giai đoạn, lô, việc làm gần đây, kho), chép vào máy rồi mở app để họ dán và gửi bằng tài khoản của mình. Không cần khoá API, app không tự gửi gì đi.
- **Sổ tay của vườn:** lưu điều đọc được hay hỏi được (tiêu đề, tóm tắt, đường link) vào cẩm nang theo cây và lô, tìm được không cần mạng, có trong sao lưu và đồng bộ.
- **Hỏi trong nhóm Facebook, Zalo:** từ nút hỏi ở cẩm nang, ca làm, kế hoạch, app soạn sẵn bài hỏi (cây, tuổi cây, giai đoạn, việc đang làm, tháng) kèm ảnh ca làm. App tự bỏ tên lô, tên vườn, tên người làm, đại lý, số tiền và số điện thoại, cho xem đúng chữ và ảnh sẽ chia sẻ, nhắc nếu người dùng gõ lại thông tin riêng. Bấm Chia sẻ để chọn Facebook, Zalo, Messenger rồi tự chọn nhóm và đăng. Lưu được link các nhóm hay vào ("Nhóm hỏi đáp của tôi"), mở nhóm một lần bấm, tìm bài cũ trên Facebook hay trong nhóm với từ khoá điền sẵn, và lưu link bài hay vào Sổ tay. Không đăng nhập Facebook, app không tự đăng gì.
- **Nhập từ Excel, Google Sheets:** đưa sổ ghi chép cũ (ca làm, nhập hàng, chi phí khác) từ file Excel .xlsx, CSV hay các ô dán từ bảng tính. App tự đoán dòng tiêu đề và cột (ngày, việc, lô, mặt hàng, số lượng, đơn giá, thành tiền, công…), đọc được ngày kiểu 05/11/2026 và tiền kiểu 1.250.000, 450.000đ, 300k, 1,2tr. Xem trước từng dòng, dòng tổng và dòng thiếu ngày được bỏ qua kèm lý do. Tên lô, vật tư, người làm, đại lý chưa có thì hỏi trước khi tạo. Lưu được cách ghép cột để lần sau tự dùng. Có file Excel mẫu để tải, và huỷ được cả một lần nhập. File đọc ngay trên máy, không gửi đi đâu. File nhiều trang thì nhập xong một trang app mở luôn trang kế. Cột Đã trả đọc theo từng dòng (để trống là trả đủ món đó), xem trước ghi rõ còn nợ đại lý bao nhiêu và báo trước món nào làm kho bị âm.
- **Xuất ra Excel:** ở màn Nhập từ Excel hay Cài đặt, tải sổ vườn về thành file .xlsx để xem, in, gửi người khác. Trang Ca làm, Nhập hàng, Chi phí khác đúng cột của file mẫu nên nhập lại được; trang Thu hoạch và bán, Trả tiền để xem. Ca hái trả theo ký có cột Trả theo ghi "ký", nhập lại thì giữ số ký hái và tự ghi lại thu hoạch. Nhập file có trang Thu hoạch thì app báo trang đó chưa nhập được. Lô mới hái một phần thì trang Thu hoạch ghi "Đang hái dở" thay vì báo lỗ. Nhập lại file xuất thì app đọc trang Trả tiền nên nợ công, nợ đại lý giữ đúng; mục giống hệt dữ liệu đã có thì app báo và bỏ qua.
- **Nhóm (tổ hợp tác, hợp tác xã, bà con cùng xã):** trưởng nhóm lập một Google Sheet chung bằng `apps-script/Nhom.gs` rồi gửi lời mời qua Zalo. Mỗi nhà dán lời mời để vào nhóm, xem trước và tự chọn phần gửi: giá một đơn vị của các món đã mua trong 6 tháng, và chi phí 12 tháng theo loại cây kèm số cây. Cả nhóm thấy giá vật tư thấp nhất, giữa, cao nhất; chi phí mỗi cây của nhóm so với nhà mình; và báo sâu bệnh 30 ngày qua. Không gửi tên lô, người làm, đại lý, nợ, ghi chú hay ảnh. Các nhà khác chỉ thấy số gộp, một món hay một loại cây phải đủ 3 nhà mới hiện; trưởng nhóm thấy từng dòng kèm tên hiển thị. Rời nhóm thì dòng của nhà mình bị xoá khỏi bảng tính nhóm.

## Yên tâm

- Không cần mạng vẫn ghi chép bình thường. Chỉ phần thời tiết, sao lưu Google Sheets và mở Google, Claude, Gemini, Facebook cần mạng.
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

Trước khi sửa mã, đọc [AGENTS.md](AGENTS.md) (việc luôn làm và không bao giờ làm) và [ARCHITECTURE.md](ARCHITECTURE.md) (app ghép với nhau thế nào).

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
js/weather.js  thời tiết Open-Meteo
js/backup.js   sao lưu file, đồng bộ Google Sheets
js/migrate.js  phiên bản dữ liệu, tự nâng dữ liệu và file sao lưu cũ
js/sales.js    thu hoạch và bán: sản lượng, người mua còn nợ, lời lỗ mỗi vụ
js/team.js     chế độ nhóm: soạn phần gửi, nói chuyện với bảng tính nhóm
js/errlog.js   nhật ký lỗi trên máy, gửi qua Zalo khi bà con bấm (Cài đặt › Báo lỗi)
js/views/sync.js  hộp Đồng bộ
apps-script/   mã dán vào Google Sheets
tests/         test chạy bằng Node (npm test) và thử trên điện thoại (tests/e2e)
```

## Ghi chú

- Thời tiết lấy từ [Open-Meteo](https://open-meteo.com). Gói miễn phí của Open-Meteo dành cho dùng phi thương mại; nếu bán app, cần xem lại điều khoản của họ.
- Số ngày từ ra hoa tới thu hoạch chỉ là số gợi ý ban đầu, người dùng sửa theo giống và vườn.

## Giấy phép

MIT, xem tệp [LICENSE](LICENSE).
