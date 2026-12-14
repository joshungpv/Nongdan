/**
 * Nongdan: sao lưu vào Google Sheets của chính bạn.
 *
 * Cách cài:
 * 1. Tạo một Google Sheet mới. Vào Tiện ích mở rộng > Apps Script.
 * 2. Xoá hết mã có sẵn, dán toàn bộ tệp này vào.
 * 3. Đổi MA_BI_MAT bên dưới thành một mã riêng, khó đoán. Bấm Lưu.
 * 4. Triển khai > Tuỳ chọn triển khai mới > Ứng dụng web.
 *    Thực thi với tư cách: Tôi. Người có quyền truy cập: Bất kỳ ai.
 * 5. Sao chép đường dẫn /exec, dán vào Nongdan (Cài đặt > Sao lưu vào Google Sheets) cùng mã bí mật.
 *
 * Dữ liệu chỉ đi từ máy bạn vào bảng tính này. Không qua máy chủ nào khác.
 * Ai có cả đường dẫn và mã bí mật mới đọc được bản sao lưu, nên đừng chia sẻ hai thứ này.
 */
const MA_BI_MAT = 'doi-ma-nay-truoc-khi-dung';

const TEN_BANG = {
  plots: 'Lô', shifts: 'Ca làm', items: 'Kho', moves: 'Nhập xuất kho', recipes: 'Công thức',
  workers: 'Công nhân', payments: 'Trả công', seasons: 'Vụ', reminders: 'Nhắc việc', flowers: 'Đợt hoa', guide: 'Cẩm nang',
  dealers: 'Đại lý', purchases: 'Lần nhập hàng', dealerPays: 'Trả nợ đại lý', plans: 'Kế hoạch', notes: 'Sổ tay', imports: 'Lần nhập file', groups: 'Nhóm hỏi đáp', sales: 'Thu hoạch và bán'
};
const BANG_GOC = '_saoluu';
const CHUNK = 40000;

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (MA_BI_MAT === 'doi-ma-nay-truoc-khi-dung') return out({ ok: false, error: 'Hãy đổi MA_BI_MAT trong Apps Script trước' });
    if (d.key !== MA_BI_MAT) return out({ ok: false, error: 'Sai mã bí mật' });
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

function doGet(e) {
  if ((e.parameter.key || '') !== MA_BI_MAT || MA_BI_MAT === 'doi-ma-nay-truoc-khi-dung') return out({ ok: false, error: 'Sai mã bí mật' });
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BANG_GOC);
  if (!sh || sh.getLastRow() === 0) return out({ ok: false, error: 'Chưa có bản sao lưu nào' });
  const text = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => String(r[0]).slice(1)).join('');
  return out({ ok: true, data: JSON.parse(text) });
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
