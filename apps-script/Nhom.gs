/**
 * Nongdan: bảng tính chung cho một nhóm nông dân (tổ hợp tác, hợp tác xã, nhóm bà con cùng xã).
 *
 * Trưởng nhóm cài MỘT LẦN:
 * 1. Tạo một Google Sheet mới, đặt tên nhóm. Vào Tiện ích mở rộng > Apps Script.
 * 2. Xoá hết mã có sẵn, dán toàn bộ tệp này vào.
 * 3. Đổi MA_NHOM thành một mã riêng cho nhóm (ít nhất 6 ký tự) và TEN_NHOM thành tên nhóm. Bấm Lưu.
 * 4. Triển khai > Tuỳ chọn triển khai mới > Ứng dụng web.
 *    Thực thi với tư cách: Tôi. Người có quyền truy cập: Bất kỳ ai.
 * 5. Trong Nongdan, mở Nhóm > Vào nhóm, dán đường dẫn /exec và mã nhóm.
 *    Rồi bấm Mời người khác để gửi lời mời qua Zalo.
 *
 * Ai giữ gì:
 * - Trưởng nhóm (chủ bảng tính) thấy từng dòng mỗi nhà đã gửi, kèm tên hiển thị của nhà đó.
 * - Các thành viên chỉ nhận về số liệu gộp: một món hay một loại cây cần ít nhất IT_NHAT nhà
 *   mới hiện số, để không ai đoán ra số của một nhà cụ thể. Báo sâu bệnh hiện không kèm tên nhà.
 * - Mỗi nhà có một mã riêng ngẫu nhiên do app tạo, không ai khác thấy trong số liệu gộp.
 *   Bấm Rời nhóm trong app thì mọi dòng của nhà đó bị xoá khỏi bảng tính này.
 * - Mỗi nhà phải đánh dấu "Tôi đồng ý" trong app trước khi gửi. Trang Thành viên ghi lúc đồng ý
 *   (cột dongY) và số phiên bản lời đồng ý (cột banDongY).
 *
 * Trưởng nhóm đang giữ số liệu của các nhà, nên:
 * - Chỉ dùng bảng tính cho nhóm, không chia sẻ cho người ngoài.
 * - Nhà nào xin xoá mà không tự bấm Rời nhóm được: xoá các dòng có mã (cột ma) của nhà đó ở mọi trang.
 * - Nhóm thôi hoạt động thì xoá bảng tính.
 */
const MA_NHOM = 'doi-ma-nhom-truoc-khi-dung';
const TEN_NHOM = 'Nhóm nông dân';
const IT_NHAT = 3;          // số nhà tối thiểu để hiện giá hay chi phí gộp
const NGAY_SAU_BENH = 30;   // báo sâu bệnh trong bao nhiêu ngày gần đây
const TOI_DA = 300000;      // giới hạn cỡ một lần gửi (ký tự)
const BAN_DONG_Y = 1;       // phiên bản lời đồng ý trong app (team.js CONSENT_VER)

const BANG = {
  tv: { ten: 'Thành viên', cot: ['ma', 'ten', 'khuvuc', 'caytrong', 'lanGui', 'dongY', 'banDongY'] },
  gia: { ten: 'Giá vật tư', cot: ['ma', 'nha', 'mon', 'loai', 'dvt', 'gia', 'thang'] },
  chi: { ten: 'Chi phí', cot: ['ma', 'nha', 'cay', 'socay', 'phan', 'thuoc', 'vattu', 'cong', 'khac', 'tong', 'tu', 'den'] },
  sau: { ten: 'Sâu bệnh', cot: ['ma', 'nha', 'ngay', 'cay', 'vande', 'muc', 'khuvuc', 'ghichu'] }
};

function doPost(e) {
  try {
    if (!e.postData || e.postData.contents.length > TOI_DA) return out({ ok: false, error: 'Gửi quá nhiều một lần' });
    const d = JSON.parse(e.postData.contents);
    const sai = kiemMa(d.code);
    if (sai) return out({ ok: false, error: sai });
    const ma = String(d.member && d.member.id || '');
    if (!/^[a-z0-9]{8,40}$/.test(ma)) return out({ ok: false, error: 'Thiếu mã nhà' });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const nha = chu(d.member.name, 40) || 'Một nhà';
      if (d.action !== 'leave' && !daDongY(d.member)) return out({ ok: false, error: 'Cần đánh dấu ô Tôi đồng ý trong app trước khi gửi. Hãy mở lại app cho app tự cập nhật.' });
      if (d.action === 'leave') {
        Object.keys(BANG).forEach(k => xoaCuaNha(ss, k, ma));
      } else if (d.action === 'alert') {
        ghiThanhVien(ss, ma, d.member);
        const a = d.alert || {};
        themDong(ss, 'sau', [{ ma: ma, nha: nha, ngay: ngayHomNay(), cay: chu(a.cay, 30), vande: chu(a.vande, 40), muc: chu(a.muc, 10), khuvuc: chu(a.khuvuc || d.member.area, 60), ghichu: chu(a.ghichu, 300) }]);
      } else if (d.action === 'send') {
        ghiThanhVien(ss, ma, d.member);
        const p = d.parts || {};
        if (Array.isArray(p.gia)) {
          xoaCuaNha(ss, 'gia', ma);
          themDong(ss, 'gia', p.gia.slice(0, 500).map(r => ({ ma: ma, nha: nha, mon: chu(r.mon, 80), loai: chu(r.loai, 20), dvt: chu(r.dvt, 20), gia: so(r.gia), thang: chu(r.thang, 7) })));
        }
        if (Array.isArray(p.chi)) {
          xoaCuaNha(ss, 'chi', ma);
          themDong(ss, 'chi', p.chi.slice(0, 20).map(r => ({ ma: ma, nha: nha, cay: chu(r.cay, 30), socay: so(r.socay), phan: so(r.phan), thuoc: so(r.thuoc), vattu: so(r.vattu), cong: so(r.cong), khac: so(r.khac), tong: so(r.tong), tu: chu(r.tu, 10), den: chu(r.den, 10) })));
        }
      } else {
        return out({ ok: false, error: 'Không rõ việc cần làm' });
      }
    } finally { lock.releaseLock(); }
    return out({ ok: true, summary: tongHop(docHet(SpreadsheetApp.getActiveSpreadsheet()), ngayHomNay()) });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  const sai = kiemMa(e.parameter.code);
  if (sai) return out({ ok: false, error: sai });
  return out({ ok: true, summary: tongHop(docHet(SpreadsheetApp.getActiveSpreadsheet()), ngayHomNay()) });
}

// Lời đồng ý app gửi kèm: { at: thời điểm ISO, ver: số phiên bản }
function daDongY(m) {
  const c = m && m.consent;
  return !!(c && +c.ver >= BAN_DONG_Y && !isNaN(Date.parse(String(c.at || ''))));
}

function kiemMa(code) {
  if (MA_NHOM === 'doi-ma-nhom-truoc-khi-dung' || MA_NHOM.length < 6) return 'Trưởng nhóm cần đổi MA_NHOM trong Apps Script trước';
  if (String(code || '') !== MA_NHOM) return 'Sai mã nhóm';
  return '';
}

// ---------- Tính số liệu gộp (không đụng tới bảng tính, để thử được) ----------

function tongHop(bang, homNay) {
  const tv = bang.tv || [];
  const nhaCo = {};
  tv.forEach(r => { nhaCo[r.ma] = true; });
  const khuvuc = {};
  tv.forEach(r => { const k = String(r.khuvuc || '').trim(); if (k) khuvuc[k] = (khuvuc[k] || 0) + 1; });

  // Giá: mỗi nhà lấy giá tháng gần nhất của món đó, rồi gộp các nhà
  const theoMon = {};
  (bang.gia || []).forEach(r => {
    const mon = String(r.mon || '').trim();
    const g = +r.gia || 0;
    if (!mon || g <= 0) return;
    const khoa = chuan(mon) + '|' + chuan(r.dvt);
    const m = theoMon[khoa] = theoMon[khoa] || { mon: mon, dvt: String(r.dvt || ''), loai: String(r.loai || ''), nha: {} };
    const cu = m.nha[r.ma];
    if (!cu || String(r.thang) > cu.thang) m.nha[r.ma] = { gia: g, thang: String(r.thang || '') };
  });
  let anGia = 0;
  const gia = [];
  Object.keys(theoMon).forEach(k => {
    const m = theoMon[k];
    const ds = Object.keys(m.nha).map(x => m.nha[x]);
    if (ds.length < IT_NHAT) { anGia++; return; }
    const g = ds.map(x => x.gia).sort((a, b) => a - b);
    gia.push({ mon: m.mon, dvt: m.dvt, loai: m.loai, soNha: ds.length, thap: g[0], giua: trungVi(g), cao: g[g.length - 1], thang: ds.map(x => x.thang).sort().pop() });
  });
  gia.sort((a, b) => b.soNha - a.soNha || a.mon.localeCompare(b.mon));

  // Chi phí mỗi cây theo loại cây trồng
  const theoCay = {};
  (bang.chi || []).forEach(r => {
    const n = +r.socay || 0;
    if (n <= 0 || !r.cay) return;
    const c = theoCay[r.cay] = theoCay[r.cay] || [];
    c.push({ phan: (+r.phan || 0) / n, thuoc: (+r.thuoc || 0) / n, vattu: (+r.vattu || 0) / n, cong: (+r.cong || 0) / n, khac: (+r.khac || 0) / n, tong: (+r.tong || 0) / n });
  });
  let anChi = 0;
  const chi = [];
  Object.keys(theoCay).forEach(cay => {
    const ds = theoCay[cay];
    if (ds.length < IT_NHAT) { anChi++; return; }
    const tb = k => Math.round(ds.reduce((a, x) => a + x[k], 0) / ds.length);
    const tong = ds.map(x => x.tong).sort((a, b) => a - b);
    chi.push({ cay: cay, soNha: ds.length, phan: tb('phan'), thuoc: tb('thuoc'), vattu: tb('vattu'), cong: tb('cong'), khac: tb('khac'), tong: tb('tong'), thap: Math.round(tong[0]), cao: Math.round(tong[tong.length - 1]) });
  });

  // Sâu bệnh gần đây, không kèm tên nhà
  const tu = luiNgay(homNay, NGAY_SAU_BENH);
  const sau = (bang.sau || [])
    .filter(r => String(r.ngay) >= tu)
    .map(r => ({ ngay: String(r.ngay), cay: String(r.cay || ''), vande: String(r.vande || ''), muc: String(r.muc || ''), khuvuc: String(r.khuvuc || ''), ghichu: String(r.ghichu || '') }))
    .sort((a, b) => b.ngay.localeCompare(a.ngay))
    .slice(0, 50);

  return { ten: TEN_NHOM, soNha: Object.keys(nhaCo).length, khuvuc: khuvuc, itNhat: IT_NHAT, gia: gia, anGia: anGia, chi: chi, anChi: anChi, sau: sau, luc: new Date().toISOString() };
}

function trungVi(g) {
  const i = Math.floor(g.length / 2);
  return g.length % 2 ? g[i] : Math.round((g[i - 1] + g[i]) / 2);
}
function chuan(s) { return String(s || '').toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim(); }
function luiNgay(ymd, n) { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); }

// ---------- Đọc, ghi bảng tính ----------

function ngayHomNay() { return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'); }
function chu(v, n) { let s = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n); if (/^[=+\-@]/.test(s)) s = "'" + s; return s; }
function so(v) { const n = Math.round(+v || 0); return isFinite(n) && n >= 0 ? n : 0; }

function bangCua(ss, k) {
  const b = BANG[k];
  let sh = ss.getSheetByName(b.ten);
  if (!sh) {
    sh = ss.insertSheet(b.ten);
    sh.setFrozenRows(1);
  }
  // Bảng tính lập từ bản cũ thiếu cột mới (dongY, banDongY): ghi lại dòng tiêu đề
  if (sh.getLastColumn() < b.cot.length || sh.getLastRow() < 1) sh.getRange(1, 1, 1, b.cot.length).setValues([b.cot]);
  return sh;
}
function docBang(ss, k) {
  const sh = ss.getSheetByName(BANG[k].ten);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), BANG[k].cot.length).getValues();
  const cot = v[0].map(String);
  return v.slice(1).map(r => { const o = {}; cot.forEach((c, i) => { o[c] = r[i] instanceof Date ? Utilities.formatDate(r[i], Session.getScriptTimeZone(), 'yyyy-MM-dd') : r[i]; }); return o; });
}
function docHet(ss) { const o = {}; Object.keys(BANG).forEach(k => { o[k] = docBang(ss, k); }); return o; }
function themDong(ss, k, rows) {
  if (!rows.length) return;
  const sh = bangCua(ss, k);
  const cot = BANG[k].cot;
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, cot.length).setNumberFormat('@').setValues(rows.map(r => cot.map(c => String(r[c] == null ? '' : r[c]))));
}
function xoaCuaNha(ss, k, ma) {
  const sh = ss.getSheetByName(BANG[k].ten);
  if (!sh || sh.getLastRow() < 2) return;
  const col = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = col.length - 1; i >= 0; i--) if (String(col[i][0]) === ma) sh.deleteRow(i + 2);
}
function ghiThanhVien(ss, ma, m) {
  xoaCuaNha(ss, 'tv', ma);
  const c = m.consent || {};
  themDong(ss, 'tv', [{ ma: ma, ten: chu(m.name, 40), khuvuc: chu(m.area, 60), caytrong: chu((m.crops || []).join(', '), 100), lanGui: new Date().toISOString(), dongY: chu(c.at, 30), banDongY: so(c.ver) }]);
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
