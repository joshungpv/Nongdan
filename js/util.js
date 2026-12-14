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
export const money = n => new Intl.NumberFormat('vi-VN').format(Math.round(+n || 0)) + ' đ';
export function moneyShort(n) {
  n = +n || 0; const a = Math.abs(n);
  const f = (v, u) => nf.format(Math.round(v * 10) / 10) + u;
  if (a >= 1e9) return f(n / 1e9, ' tỷ');
  if (a >= 1e6) return f(n / 1e6, ' tr');
  if (a >= 1e3) return Math.round(n / 1e3) + 'k';
  return nf.format(Math.round(n));
}
export const toNum = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
// Ô nhập tiền: cho gõ 150000 hoặc 150.000
export const toMoney = v => { const s = String(v ?? '').replace(/[^\d-]/g, ''); return s ? parseInt(s, 10) || 0 : 0; };
export const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (+f(x) || 0), 0);
