// @ts-check
// Các hàm tiện ích dùng chung
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const parse = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const addMonths = (s, n) => { const d = parse(s); d.setDate(1); d.setMonth(d.getMonth() + n); return ymd(d); };
export const diffDays = (a, b) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
export const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
export const fmtDM = s => s ? fmtDate(s).slice(0, 5) : '';
export const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const WD_LONG = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
export const fmtDay = s => `${WD[parse(s).getDay()]}, ${fmtDM(s)}`;
export const fmtDayLong = s => `${WD_LONG[parse(s).getDay()]}, ${fmtDate(s)}`;
export const weekStart = s => { const d = parse(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return ymd(d); };
export const monthKey = s => s.slice(0, 7);
export const monthEnd = s => { const d = parse(s); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
export const monthLabel = s => { const d = parse(s); return `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`; };

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
export const num = n => nf.format(Math.round((+n || 0) * 100) / 100);
/** Số điền sẵn vào ô nhập: số đã lưu thì có dấu chấm ("300.000"), chữ đang gõ dở thì để nguyên */
/** Hai tên coi là một người, một món: bỏ khoảng trắng hai đầu, không phân biệt hoa thường. */
export const sameName = (a, b) => String(a || '').trim().toLocaleLowerCase('vi') === String(b || '').trim().toLocaleLowerCase('vi');
export const numIn = v => typeof v === 'number' ? (v ? num(v) : '') : (v ?? '');
export const money = n => new Intl.NumberFormat('vi-VN').format(Math.round(+n || 0)) + ' đ';
export function moneyShort(n) {
  n = +n || 0; const a = Math.abs(n);
  const f = (v, u) => nf.format(Math.round(v * 10) / 10) + u;
  if (a >= 1e9) return f(n / 1e9, ' tỷ');
  if (a >= 1e6) return f(n / 1e6, ' tr');
  if (a >= 1e3) return Math.round(n / 1e3) + 'k';
  return nf.format(Math.round(n));
}
// Đọc số kiểu Việt: "1.300" là một nghìn ba trăm, "1,5" là một rưỡi, "1.300,5" cũng được.
// money: số có nhóm ba chữ số sau dấu phẩy là phần nghìn ("150,000"), vì tiền ít khi có số lẻ.
/** @param {string} s @param {boolean} [money] */
function readVN(s, money = false) {
  s = s.replace(/[\s\u00a0]/g, '');
  const neg = s.startsWith('-');
  if (neg) s = s.slice(1);
  const dot = s.lastIndexOf('.'), com = s.lastIndexOf(',');
  if (dot >= 0 && com >= 0) s = dot > com ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  else if (dot >= 0) { if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); }
  else if (com >= 0) s = (money ? /^\d{1,3}(,\d{3})+$/ : /^\d{1,3}(,\d{3}){2,}$/).test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? (neg ? -n : n) : 0;
}
// Ô số lượng: "1.300", "1,5", "2 tấn", "3 tạ", "5 yến", "1200 kg"
const UNITS = [[/(tấn)$/, 1000], [/(tạ)$/, 100], [/(yến)$/, 10], [/(kg|kí|ký|ki|ky)$/, 1]];
export const toNum = (/** @type {any} */ v) => {
  let s = String(v ?? '').trim().toLocaleLowerCase('vi').replace(/\s+/g, '');
  let mul = 1;
  for (const [re, m] of UNITS) if (/** @type {RegExp} */ (re).test(s)) { s = s.replace(/** @type {RegExp} */ (re), ''); mul = /** @type {number} */ (m); break; }
  return Math.round(readVN(s) * mul * 1e6) / 1e6;
};
// Ô nhập tiền: 150000, 150.000, 150,000, "50tr", "1,5 triệu", "1tr2", "500k", "500 nghìn", "2 tỷ", "150.000 đ"
const SCALE = [[/^(tỷ|tỉ|ty|ti)/, 1e9], [/^(triệu|trieu|tr|m)/, 1e6], [/^(nghìn|ngàn|nghin|ngan|k|n)/, 1e3]];
export const toMoney = (/** @type {any} */ v) => {
  let s = String(v ?? '').trim().toLocaleLowerCase('vi').replace(/\s+/g, '').replace(/(đồng|dong|vnđ|vnd|đ)$/, '');
  if (!s) return 0;
  const m = s.match(/^(-?[\d.,]*\d)([a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ]+)(\d*)$/);
  if (m) {
    const sc = SCALE.find(([re]) => /** @type {RegExp} */ (re).test(m[2]));
    if (sc) {
      // "1tr2" là 1,2 triệu; "1tr250" là 1,25 triệu
      const base = m[3] ? readVN(m[1]) + parseFloat('0.' + m[3]) : readVN(m[1]);
      return Math.round(base * /** @type {number} */ (sc[1]));
    }
  }
  return Math.round(readVN(s.replace(/[^\d.,-]/g, ''), true));
};
/**
 * Ô tiền đang gõ: chỉ có chữ số (và dấu chấm) thì thêm dấu chấm hàng nghìn, giữ chỗ con trỏ theo số chữ số bên phải.
 * Có chữ ("50tr", "500k") hay dấu phẩy thì để nguyên.
 * @param {string} v @param {number} caret
 * @returns {{ value: string, caret: number } | null}
 */
export function groupMoney(v, caret = v.length) {
  if (!/^\d[\d.]*$/.test(v)) return null;
  const digits = v.replace(/\./g, '').replace(/^0+(?=\d)/, '');
  const right = v.slice(caret).replace(/\./g, '').length;
  const value = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (value === v) return null;
  let pos = value.length, n = 0;
  while (pos > 0 && n < right) { pos--; if (value[pos] !== '.') n++; }
  return { value, caret: pos };
}
export const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (+f(x) || 0), 0);
// Diện tích ghi ở lô ("1 ha", "0,6 ha", "5.000 m2") đổi ra m²; đơn vị khác (sào, công) hay không đọc được thì 0
export function areaM2(a) {
  const m = String(a || '').toLocaleLowerCase('vi').match(/^\s*([\d.,]+)\s*(ha|héc|hecta|m2|m²|mét vuông)/);
  if (!m) return 0;
  const n = +m[1].replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') || 0;
  return /^h/.test(m[2]) ? n * 10000 : n;
}
