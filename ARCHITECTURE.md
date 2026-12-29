# Kiến trúc Nongdan (một trang)

## Hình dạng chung

Một trang web tĩnh (PWA), JavaScript thuần dạng ES module, **không có bước build**. GitHub Pages phục vụ nguyên thư mục ở `/Nongdan/`. Không có máy chủ: mọi dữ liệu nằm trong IndexedDB trên máy người dùng.

```
index.html ── js/app.js ──┬── js/store.js ── js/db.js ── IndexedDB 'nongdan'
                          │        └── js/migrate.js
                          ├── js/views/*.js   (mỗi màn một file)
                          ├── js/ui.js        (sheet, ask, toast)
                          └── js/backup.js ── file .json  /  Google Sheets của người dùng
sw.js: giữ sẵn mọi file để mở không cần mạng; `js/update.js` báo "Có bản mới" khi bản sw mới nhận quyền
```

## Dữ liệu

- **`js/db.js`**: mở IndexedDB, mỗi bảng (`STORES`) là một object store có khoá `id`. Không có IndexedDB (trình duyệt riêng tư, test) thì tự dùng bộ nhớ tạm.
- **`js/store.js`**: khi mở app, `load()` nạp hết các bảng vào `S` (vd `S.shifts`, `S.items`) rồi chỉ đọc từ bộ nhớ. Ghi bằng `save(store, o)` / `remove(store, id)`: ghi xuống IndexedDB, cập nhật `S`, rồi báo các màn vẽ lại. `quietly(fn)` gom nhiều lần ghi thành một lần vẽ.
- `DATA` = mọi bảng trừ `photos` và `meta`. Đây là thứ được sao lưu và đồng bộ. Ảnh (`photos`, dạng Blob) chỉ nằm trên máy, trừ khi đăng nhập tài khoản (bản 2.0.0) thì ảnh cũng lên máy chủ.
- `meta` giữ một bản ghi `settings` (tên vườn, toạ độ, đường dẫn Sheets, `schema`...) và bản ghi `geo`: vị trí 3 trụ góc của từng lô (`js/plotGeo.js`, toán ở `js/geoGrid.js`, màn ở `js/views/plotGeoView.js`, hình thật và cả vườn vẽ bằng SVG ở `js/views/plotShape.js`). `geo` là vị trí chính xác nên chỉ nằm trên máy: ghi bằng `rawPut` (không vào sổ thay đổi của tài khoản), không nằm trong sao lưu hay đồng bộ; `load()` nạp vào `S.geo`, xoá lô hay Xoá toàn bộ thì xoá theo.
- Các con số (tồn kho, nợ công, nợ đại lý, chi phí) **không lưu sẵn** mà tính lại từ bản ghi gốc:
  - tồn kho = tổng `moves` (`open` tồn đầu, `buy` nhập, `use` dùng trong ca làm, `adjust` kiểm kho);
  - nợ công = công trong `shifts` trừ `payments`;
  - nợ đại lý = `purchases` trừ tiền trả lúc mua và `dealerPays`;
  - thu hoạch và bán (`js/sales.js`): bảng `sales` có bốn loại dòng, `thu` (số ký hái, lô), `phoi` (phơi xong: `fromQty` ký `from` tươi ra `qty` ký `product` khô, lô), `ban` (số ký, giá, người mua, tiền nhận lúc bán), `thu_tien` (người mua trả thêm). Kg mỗi lô tính theo dạng khô khi đã phơi (`js/plotKg.js`: mẻ phơi chung nhiều lô chia theo số ký tươi mỗi lô đang có, form Phơi xong điền sẵn và báo khi vượt số ký của lô đã chọn); giá thành mỗi ký giữa mùa chỉ lấy chi phí các lô đã hái (`partial`). Người mua còn nợ, nông sản còn trong nhà và lời lỗ vụ (`seasonReport`) đều tính lại từ các dòng này; chi phí lấy từ `costs()` theo lúc dùng. Tiền người mua trả thêm trừ vào lần bán cũ nhất trước (`saleOwing`). `byCrop` tách lời lỗ theo loại cây: chi phí lô đi theo cây của lô, chi phí không chọn lô là chi chung. Hàng còn trong nhà theo từng vụ ở `js/seasonStock.js`: form Ghi bán chọn sẵn vụ cũ nhất còn hàng đó (tiêu để dành bán sau khi hết vụ vẫn tính cho vụ làm ra), hỏi khi vụ đã chọn không đủ hàng; thẻ lời lỗ báo vụ bán nhiều hơn số làm ra (`oversold`). Vụ đã hết mà chưa có vụ mới thì Hôm nay và Thu hoạch & bán nhắc tạo vụ nối tiếp (`js/views/seasonNudge.js`). Thẻ So sánh các vụ ở `js/views/seasonCompare.js` (gọi `seasonReport` cho 8 vụ gần nhất). Lô đánh dấu `young` (mới trồng) mà chưa thu hoạch trong vụ thì chi phí để riêng, không trừ vào lời vụ (`seasonResult` trong `js/youngPlots.js`, dùng ở Thu hoạch & bán, Chi phí, So sánh các vụ).
- `saveShift`, `savePurchase` và hàm xoá tương ứng trong `store.js` ghi kèm các `moves`, nên luôn dùng chúng thay vì `save('shifts', ...)`. Tiền vật tư của ca tính lúc lưu và giữ theo giá lúc ghi: sửa ca cũ không làm đổi chi phí vụ cũ (`js/matCost.js`). Giá hàng trong kho (`itemAvg`) là bình quân gia quyền di động của hàng đang còn (`stockPrice`); ca làm lấy giá tại ngày của ca.
- **Phiên bản dữ liệu**: `js/migrate.js` có `SCHEMA` và các bước nâng. Bản 4 (15/12/2026) thêm dòng `phoi` và ghi `by: 'cong'|'kg'` cho từng dòng công trong ca làm (trả theo công hay theo ký hái). Không cần nâng bản cho hai trường thêm sau: dòng `thu` có `shiftId` là app tự ghi từ ca hái trả theo ký (sửa, xoá ca thì sửa, xoá theo); ca làm có `harvestId` là ca mở từ form Thu hoạch, số ký đã ghi ở đó. `load()` nâng dữ liệu cũ trên máy; `restore()` nâng file sao lưu cũ trước khi thay dữ liệu.

## Màn hình

- `js/app.js` giữ `NAV` (mã mục, tên, biểu tượng, module). Điều hướng bằng `#ten-muc` trên địa chỉ; mỗi lần đổi hay có dữ liệu mới thì gọi `render(root)` của màn đang mở.
- Mỗi `js/views/*.js` xuất `render(root)`: dựng HTML bằng chuỗi (luôn qua `esc()` cho chữ người dùng nhập) và gắn một `root.onclick` dùng `data-*` để biết nút nào được bấm.
- Hộp thoại: `sheet(title, html)` (tấm trượt `#sheet`), `ask(câu, nút)` (hỏi có/không `#ask`), `toast(chữ)`. Hỏi Google/Claude/Gemini dùng `#panel` trong `js/ask.js`.
- Ca làm mở bằng `openShift()` trong `js/views/shiftForm.js` từ nhiều nơi.

## Ra ngoài máy (chỉ khi người dùng bấm hoặc đã bật)

| Việc | File | Gửi gì |
|---|---|---|
| Sao lưu file | `backup.js` | tải `nongdan-YYYY-MM-DD.json` về máy |
| Đồng bộ Google Sheets | `backup.js`, `apps-script/Code.gs` | toàn bộ `DATA` tới Apps Script của chính người dùng, kèm mã bí mật app tự tạo; bảng tính giữ mã của máy đầu tiên (`views/sync.js` có các bước cài và link `#ket-noi?u=…&k=…` cho máy mới) |
| Thời tiết | `weather.js` | toạ độ vườn tới Open-Meteo, đã làm tròn 2 số lẻ (khoảng 1 km) bởi `roundLoc()` trong `store.js` lúc lưu và lúc mở app; `clearPlace()` xoá vị trí |
| Hỏi Google, Claude, Gemini | `ask.js` | chữ câu hỏi họ thấy và có thể sửa |
| Hỏi nhóm Facebook, Zalo | `groups.js` | bài đã bỏ tên lô, người, số điện thoại, số tiền, họ xem trước |
| Nhóm | `team.js`, `views/team.js`, `views/teamForms.js`, `apps-script/Nhom.gs` | giá một đơn vị các món đã mua 6 tháng, chi phí 12 tháng theo loại cây kèm số cây, báo sâu bệnh (đã bỏ tên riêng), tên hiển thị và thôn xã họ tự gõ; chỉ tới đường dẫn `script.google.com/macros/s/…/exec` của trưởng nhóm, họ xem trước |
| Tài khoản (bản 2.0.0) | `cloud.js`, `cloudApi.js`, `views/account.js`, `views/accountManage.js` | khi đã đăng nhập: mọi bảng `DATA`, ảnh, phần cài đặt vườn (`GARDEN_KEYS`) tới máy chủ Nongdan cùng địa chỉ với app; `views/privacy.js` lấy người giữ, nơi đặt, số ngày sao lưu từ `GET api/info` |
| Báo lỗi | `errlog.js`, `views/errors.js` | nhật ký lỗi (đã che đường dẫn Sheets, mã bí mật, dãy số), họ xem trước rồi chép, chia sẻ hoặc tải file |

Trang `views/privacy.js` (`#du-lieu`, Dữ liệu của bạn) nói cho người dùng đúng bảng trên bằng lời thường, kèm những gì đang bật. Thêm một chỗ gửi dữ liệu ra ngoài thì sửa cả bảng này, trang đó và mục Dữ liệu của bạn trong README.

Nhật ký lỗi nằm trong `localStorage` (khoá `nongdan-loi`, tối đa 50 lỗi), không nằm trong sao lưu hay đồng bộ. Lỗi khi mở màn, lỗi trang và lỗi chưa xử lý được ghi tự động; ghi thêm bằng `logError(e, 'việc đang làm')`.

## Chế độ nhóm

Cấu hình nhóm nằm ở `S.settings.team` (đường dẫn, mã nhóm, tên hiển thị, thôn xã, `memberId` ngẫu nhiên, `consentAt` và `consentVer` của lời đồng ý, số liệu gộp lần tải gần nhất). Gửi đi cần `hasConsent()`; `memberInfo()` gửi kèm lời đồng ý và `Nhom.gs` từ chối gửi khi thiếu, ghi lúc đồng ý vào trang Thành viên. Đổi nội dung lời đồng ý (`consentBox` trong `views/teamForms.js`) thì tăng `CONSENT_VER` trong `team.js` và `BAN_DONG_Y` trong `Nhom.gs`. Không có bảng dữ liệu mới. `apps-script/Nhom.gs` chạy trong Google Sheet của trưởng nhóm: ghi từng dòng các nhà gửi (bảng Thành viên, Giá vật tư, Chi phí, Sâu bệnh), mỗi lần gửi thay phần cũ của nhà đó, và trả về `tongHop()`: chỉ số gộp, một món hay một loại cây phải đủ `IT_NHAT` nhà mới hiện, báo sâu bệnh không kèm tên nhà. `tongHop()` không đụng tới bảng tính nên test chạy được bằng Node (`tests/team.test.js`).

## Nhập từ Excel

`js/xlsx.js` tự đọc và ghi .xlsx/.csv (không thư viện ngoài). `js/importRead.js` đoán dòng tiêu đề, ghép cột, đọc ngày và tiền kiểu Việt Nam. `js/importer.js` xem trước, nhập và huỷ lần nhập (mỗi bản ghi nhập có `importId`). Màn hình ở `js/views/importView.js`. `js/exporter.js` xuất sổ vườn ra .xlsx với đúng cột của file mẫu, để xuất rồi nhập lại ra cùng số liệu (có test). `kindScore` đếm cột riêng của từng loại sổ; điểm 0 là trang không nhập được (app bỏ qua khi tự mở trang kế). `viewOnly` nhận ra trang chỉ để xem (Thu hoạch, Trả tiền, Đọc trước) để báo người dùng. Ca hái trả theo ký có cột Trả theo; khi nhập lại, `syncPicked` (ở `js/sales.js`, dùng chung với form ca làm) ghi lại số ký hái vào Thu hoạch. `js/importExtra.js` đọc trang Trả tiền (lần trả công đi kèm ca làm, trả nợ đại lý đi kèm nhập hàng) và đánh dấu mục trùng với dữ liệu đang có (cùng ngày, cùng việc, cùng số tiền, cùng người làm và lô; mặc định bỏ qua, mục bỏ qua không tính vào tên mới, kho âm và lần trả sẽ ghi). Ca hái theo ký trùng ngày, trùng lô với một lần hái ghi tay thì form ca làm hỏi trước khi ghi thêm. `tests/xuatExcel.test.js` xuất file thật, đọc lại từng trang rồi nhập vào vườn trống để so khớp.

## Máy chủ (bản 2.0.0, không bắt buộc)

Ai muốn tài khoản và đồng bộ thì tự cài máy chủ bằng Docker Compose (`compose.yaml` ở gốc repo, hướng dẫn ở `docs/CAI-MAY-CHU.md`). Bản trên GitHub Pages vẫn chạy không cần máy chủ.

```
Caddy (HTTPS, phục vụ app tĩnh) ── /api/* ── server/ (Node, chỉ dùng thư viện pg) ── PostgreSQL
                                                  └── ổ dữ liệu photos (ảnh)
backup: pg_dump + nén ảnh mỗi ngày vào backups/
```

- `server/src/`: `auth.js` (số điện thoại + mật khẩu, mã khôi phục), `sync.js` (đẩy, kéo theo số thứ tự rev, bản bị ghi đè giữ 30 ngày), `photos.js`, `account.js` (xuất, xoá tài khoản).
- `server/migrations/NNN_*.sql`: chạy tự động khi máy chủ khởi động, mỗi file một lần, lỗi thì không đổi gì.
- Thiết kế đầy đủ: `docs/v2-thiet-ke.md`.

Phía app (chỉ hiện khi `GET api/info` trả lời, tức app chạy cùng máy chủ; trên GitHub Pages không có gì đổi):

- `js/cloudApi.js`: `call()` gọi `api/` cùng địa chỉ với app, `info()` hỏi có máy chủ không.
- `js/db.js` có bảng `sync` (sổ thay đổi, không sao lưu, không đồng bộ) và `setHook()`. Khi đã đăng nhập, mỗi lần `put`, `del`, `putMany`, `clear` ở bảng `DATA`, `photos` hay cài đặt vườn đều để lại một dòng `{s, r, rev, ver, dirty, del}`. `rawPut`, `rawDel`, `rawClear` ghi mà không để lại dòng (dùng khi ghi đồ lấy từ máy chủ, khi đăng xuất).
- `js/cloud.js`: đăng nhập rồi chọn `begin(token, user, 'upload' | 'replace')`, `syncNow()` = gửi các dòng `dirty` (mỗi lượt 500), kéo thay đổi từ `lastRev`, rồi ảnh. Dòng đang `dirty` thì không bị đồ kéo về ghi đè (lần sau gửi lên, bản gửi sau thắng). Cài đặt chỉ đồng bộ phần vườn (`GARDEN_KEYS`), lưu ở máy chủ là `meta/garden`. Tự đồng bộ 5 giây sau mỗi lần ghi, khi có mạng lại và khi mở lại app.
- `js/views/accountManage.js`: đổi mật khẩu, máy đang đăng nhập, tải dữ liệu (`account/export`, cùng dạng file sao lưu) và ảnh (`.zip`), xoá tài khoản.
- `js/views/account.js`: Đăng nhập, Tạo tài khoản (lời đồng ý, `CONSENT_VER`), Quên mật khẩu, mã khôi phục, hỏi gộp hay bỏ sổ trên máy, thẻ Tài khoản trong Cài đặt. Xoá toàn bộ khi đang đăng nhập thì đăng xuất trước, để không xoá luôn sổ trên tài khoản.
- Cẩm nang mẫu có mã cố định (`g-<khoá>`), nên hai máy cùng vườn không bị nhân đôi cẩm nang.

## Kiểm tra

- `npm run check` = ESLint + `tsc` (kiểm kiểu những file có `// @ts-check`) + `node --test tests/*.test.js`.
- Test chạy app thật trong jsdom (`tests/env.js`): bấm nút, đọc màn hình, kiểm `S`.
- `tests/e2e/` chạy bằng Playwright trên màn hình Android và iPhone.
- `server/tests/`: kiểm máy chủ với PostgreSQL thật (`cd server && npm test`, cần biến `PG*` trỏ tới cơ sở dữ liệu tên có chữ `test`).
- `tests/cloud.test.js` thử tài khoản và đồng bộ với máy chủ giả trong bộ nhớ (`tests/fakeServer.js`); `tests/cloudMayChu.test.js` và `tests/e2e/taiKhoan.spec.js` thử với máy chủ thật trên bộ Docker Compose (CI job Tài khoản và đồng bộ: hai điện thoại cùng tài khoản, mất mạng rồi có mạng lại, ảnh).
- `tests/deploy/kiem-cai-dat.sh`: dựng cả bộ bằng Docker Compose, kiểm cài lần đầu, cập nhật chỉ khởi động lại phần đổi, sao lưu và khôi phục.
