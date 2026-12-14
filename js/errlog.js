// @ts-check
// Nhật ký lỗi ngay trên máy: ghi lại lỗi để bà con gửi cho người làm app qua Zalo khi cần.
// Không tự gửi đi đâu. Không ghi dữ liệu vườn; đường dẫn Sheets, mã bí mật và dãy số dài bị che trước khi lưu.
// Lưu trong localStorage (không nằm trong sao lưu hay đồng bộ), giữ 50 lỗi gần nhất.

const KEY = 'nongdan-loi';
const MAX = 50;
/** @type {() => string[]} */
let secrets = () => [];

/** @typedef {{ at: string, where: string, msg: string, stack: string, screen: string, n?: number }} ErrorEntry */

/** Che những gì có thể là thông tin riêng. @param {string} s */
export function clean(s) {
  let t = String(s || '');
  for (const x of secrets()) if (x && x.length > 3) t = t.split(x).join('(ẩn)');
  return t
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/g, '$1') // bỏ phần ?… sau đường dẫn
    .replace(/https:\/\/script\.google\.com\/[^\s)]*/g, '(đường dẫn Sheets)')
    .replace(/\b(key|token|secret|ma)=\S+/gi, '$1=(ẩn)')
    .replace(/\d[\d .-]{6,}\d/g, '(số)')
    .replace(/blob:\S+/g, 'blob:')
    .slice(0, 1500);
}

/** @returns {ErrorEntry[]} */
export function list() {
  try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch { return []; }
}

/** @param {ErrorEntry[]} a */
function write(a) {
  try { localStorage.setItem(KEY, JSON.stringify(a.slice(-MAX))); } catch { /* đầy hoặc bị chặn: bỏ qua */ }
}

/**
 * Ghi một lỗi. Lỗi giống hệt lỗi vừa ghi thì chỉ tăng số lần.
 * @param {any} e
 * @param {string} [where]
 */
export function logError(e, where = '') {
  const msg = clean(e && e.message ? e.message : String(e));
  if (!msg) return;
  const stack = clean(e && e.stack ? String(e.stack).split('\n').slice(0, 8).join('\n') : '');
  const screen = clean(typeof location === 'undefined' ? '' : location.hash || '#hom-nay');
  const a = list();
  const last = a[a.length - 1];
  if (last && last.msg === msg && last.where === where && last.screen === screen) { last.n = (last.n || 1) + 1; last.at = new Date().toISOString(); }
  else a.push({ at: new Date().toISOString(), where: clean(where), msg, stack, screen });
  write(a);
}

export const clearErrors = () => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } };

/** Chữ để gửi: đúng những gì bà con thấy trên màn hình. @param {ErrorEntry[]} [a] */
export function reportText(a = list()) {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  const scr = typeof window === 'undefined' ? '' : `${window.innerWidth}×${window.innerHeight}`;
  const head = [
    'Nhật ký lỗi Nongdan',
    `Ngày gửi: ${new Date().toLocaleString('vi-VN')}`,
    `Trình duyệt: ${nav ? String(nav.userAgent).slice(0, 200) : ''}`,
    `Màn hình: ${scr}`,
    `Số lỗi: ${a.length}`,
  ];
  const body = a.slice().reverse().map((x, i) => [
    `${i + 1}. ${new Date(x.at).toLocaleString('vi-VN')}${x.n > 1 ? ` (${x.n} lần)` : ''} · ${x.screen}${x.where ? ` · ${x.where}` : ''}`,
    `   ${x.msg}`,
    ...(x.stack ? x.stack.split('\n').map(l => '   ' + l.trim()) : []),
  ].join('\n'));
  return [...head, '', ...body].join('\n');
}

/**
 * Bắt mọi lỗi chưa xử lý trên trang.
 * @param {() => string[]} getSecrets những chuỗi cần che (đường dẫn Sheets, mã bí mật)
 */
export function initErrorLog(getSecrets) {
  secrets = getSecrets;
  window.addEventListener('error', e => logError(e.error || e.message, 'lỗi trang'));
  window.addEventListener('unhandledrejection', e => logError(e.reason, 'lỗi chưa xử lý'));
}
