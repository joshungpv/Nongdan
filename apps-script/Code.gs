/**
 * Nongdan: sao lưu vào Google Sheets của chính bạn.
 *
 * Cách cài (không phải sửa dòng mã nào):
 * 1. Trong Nongdan, mở Đồng bộ và bấm "Chép mã Apps Script".
 * 2. Tạo một Google Sheet mới. Vào Tiện ích mở rộng > Apps Script.
 * 3. Xoá hết mã có sẵn, dán mã vừa chép. Bấm Lưu.
 * 4. Triển khai > Tuỳ chọn triển khai mới > Ứng dụng web.
 *    Thực thi với tư cách: Tôi. Người có quyền truy cập: Bất kỳ ai. Bấm Triển khai và cho phép.
 * 5. Sao chép đường dẫn /exec, dán vào Nongdan rồi bấm Kết nối.
 *
 * Nongdan tự tạo mã bí mật. Máy đầu tiên kết nối sẽ giữ mã đó; máy khác phải có đúng mã mới đọc hay ghi được.
 * Mã và một link mở nhanh được ghi vào tab "Kết nối Nongdan" của bảng tính này, để dùng khi đổi máy.
 * Dữ liệu chỉ đi từ máy bạn vào bảng tính này. Không qua máy chủ nào khác.
 * Đừng chia sẻ bảng tính hay tab Kết nối Nongdan cho người lạ.
 */
// Người đã cài bản cũ và tự đặt mã ở đây: giữ nguyên, mã này vẫn được dùng. Người mới: để trống.
const MA_BI_MAT = '';

const TEN_BANG = {
  plots: 'Lô', shifts: 'Ca làm', items: 'Kho', moves: 'Nhập xuất kho', recipes: 'Công thức',
  workers: 'Công nhân', payments: 'Trả công', seasons: 'Vụ', reminders: 'Nhắc việc', flowers: 'Đợt hoa', guide: 'Cẩm nang',
  dealers: 'Đại lý', purchases: 'Lần nhập hàng', dealerPays: 'Trả nợ đại lý', plans: 'Kế hoạch', notes: 'Sổ tay', imports: 'Lần nhập file', groups: 'Nhóm hỏi đáp', sales: 'Thu hoạch và bán', posts: 'Trụ'
};
const BANG_GOC = '_saoluu';
const BANG_KET_NOI = 'Kết nối Nongdan';
const CHUNK = 40000;
const MA_CU = 'doi-ma-nay-truoc-khi-dung';

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const sai = kiemMa(d.key, d.app);
    if (sai) return out({ ok: false, error: sai });
    delete d.key;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      luuBanGoc(ss, JSON.stringify(d));
      Object.keys(TEN_BANG).forEach(k => ghiBang(ss, TEN_BANG[k], (d.stores && d.stores[k]) || []));
    } finally { lock.releaseLock(); }
    return out({ ok: true, at: new Date().toISOString() });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

// ?key=… lấy bản sao lưu về. Thêm &hello=1 để chỉ kiểm kết nối (không gửi dữ liệu), &app=… để ghi link mở nhanh.
function doGet(e) {
  const p = e.parameter || {};
  const sai = kiemMa(p.key, p.app);
  if (sai) return out({ ok: false, error: sai });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BANG_GOC);
  const co = !!(sh && sh.getLastRow() > 0);
  if (p.hello) return out({ ok: true, hello: 2, hasBackup: co });
  if (!co) return out({ ok: false, error: 'Chưa có bản sao lưu nào' });
  const text = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0]).slice(1)).join('');
  return out({ ok: true, data: JSON.parse(text) });
}

// Mã đang dùng: mã tự đặt ở đầu tệp (bản cũ), hoặc mã máy đầu tiên gửi lên (lưu trong Thuộc tính tập lệnh)
function maDangDung() {
  if (MA_BI_MAT && MA_BI_MAT !== MA_CU) return MA_BI_MAT;
  return PropertiesService.getScriptProperties().getProperty('MA_KET_NOI') || '';
}

// Trả về lời báo lỗi, hoặc '' nếu mã đúng. Bảng tính chưa nối với máy nào thì nhận mã của máy này.
function kiemMa(key, app) {
  key = String(key || '');
  if (!key) return 'Thiếu mã bí mật';
  let ma = maDangDung();
  if (!ma) {
    if (key.length < 12) return 'Mã bí mật quá ngắn';
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      ma = maDangDung();
      if (!ma) { PropertiesService.getScriptProperties().setProperty('MA_KET_NOI', key); ma = key; }
    } finally { lock.releaseLock(); }
  }
  if (key !== ma) return 'Sai mã bí mật. Bảng tính này đã nối với mã khác: mở tab "' + BANG_KET_NOI + '" trong bảng tính để lấy đúng mã.';
  try { ghiKetNoi(SpreadsheetApp.getActiveSpreadsheet(), ma, app); } catch (err) { /* không ghi được tab thì vẫn đồng bộ */ }
  return '';
}

// Tab ghi đường dẫn, mã và link mở nhanh, để khi đổi máy chỉ cần mở bảng tính và bấm link
function ghiKetNoi(ss, ma, app) {
  const url = ScriptApp.getService().getUrl();
  const sh = ss.getSheetByName(BANG_KET_NOI) || ss.insertSheet(BANG_KET_NOI, 0);
  const cu = sh.getLastRow() >= 4 ? String(sh.getRange(4, 2).getValue()) : '';
  let link = cu;
  if (/^https:\/\/[^\s'"<>#]+$/.test(String(app || '')) && /\/exec$/.test(url)) {
    link = app + '#ket-noi?u=' + encodeURIComponent(url) + '&k=' + encodeURIComponent(ma);
  }
  if (sh.getLastRow() >= 4 && String(sh.getRange(2, 2).getValue()) === url && String(sh.getRange(3, 2).getValue()) === ma && cu === link) return;
  const rows = [
    ['Nongdan', 'Giữ tab này cho riêng mình. Khi đổi điện thoại: mở bảng tính này trên máy mới, bấm link ở dòng 4.'],
    ['Đường dẫn ứng dụng web', url],
    ['Mã bí mật', ma],
    ['Link mở nhanh trên máy mới', link || 'Mở Nongdan, bấm Đồng bộ rồi dán đường dẫn và mã ở trên.']
  ];
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 2).setNumberFormat('@').setValues(rows);
  sh.setColumnWidth(1, 220);
  sh.setColumnWidth(2, 600);
}

// Bản đầy đủ để khôi phục: chia nhỏ chuỗi JSON vào cột A, mỗi ô thêm dấu ~ ở đầu để Sheets không đổi kiểu dữ liệu
function luuBanGoc(ss, text) {
  const sh = ss.getSheetByName(BANG_GOC) || ss.insertSheet(BANG_GOC);
  sh.clear();
  const rows = [];
  for (let i = 0; i < text.length; i += CHUNK) rows.push(['~' + text.slice(i, i + CHUNK)]);
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
  try { sh.hideSheet(); } catch (e) { /* bảng duy nhất thì không ẩn được */ }
}

// Bảng dễ đọc để xem trên Sheets
function ghiBang(ss, name, rows) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.clearContents();
  if (!rows.length) return;
  const keys = [];
  rows.forEach(r => Object.keys(r).forEach(k => { if (keys.indexOf(k) < 0) keys.push(k); }));
  const vals = [keys].concat(rows.map(r => keys.map(k => {
    const v = r[k];
    let s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return s;
  })));
  sh.getRange(1, 1, vals.length, keys.length).setNumberFormat('@').setValues(vals);
  sh.setFrozenRows(1);
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
