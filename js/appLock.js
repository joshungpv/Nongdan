// @ts-check
// Khoá app bằng mã số (tuỳ chọn), cho máy dùng chung với con cái hay lỡ để người khác cầm máy.
// Dùng thử 29/12/2026 (tổ 5 nhà): con anh Sáu mở app là thấy ngay tiền nợ công, nợ đại lý, số điện thoại người làm.
// Mã chỉ nằm trên máy này (không vào file sao lưu, Google Sheets, tài khoản). Khoá này để người cầm máy không xem
// được sổ, không phải mã hoá dữ liệu: người rành máy tính vẫn đọc được dữ liệu trình duyệt.
import { $ } from './util.js';
import { parkToast } from './ui.js';

const KEY = 'nongdan-khoa';
export const AWAY_MIN = 5;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
export const lockSet = () => !!read()?.hash;
export const clearLock = () => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } };
export const pinOk = pin => /^\d{4,8}$/.test(String(pin || ''));

async function hashOf(pin, salt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function setPin(pin) {
  const salt = [...crypto.getRandomValues(new Uint32Array(4))].join('-');
  localStorage.setItem(KEY, JSON.stringify({ salt, hash: await hashOf(String(pin), salt) }));
}
export async function checkPin(pin) { const o = read(); return !!o && (await hashOf(String(pin || ''), o.salt)) === o.hash; }

let showing = false, wrong = 0, waitTill = 0;
/** Hiện màn khoá (nằm trên mọi hộp đang mở, chữ đang gõ dở không mất). onForgot: Quên mã */
export function showLock(onForgot) {
  if (!lockSet() || showing) return;
  showing = true;
  let d = /** @type {HTMLDialogElement} */ ($('#lock'));
  if (!d) { d = document.createElement('dialog'); d.id = 'lock'; d.setAttribute('aria-label', 'Sổ vườn đang khoá'); document.body.append(d); }
  parkToast();
  d.innerHTML = `<form method="dialog" class="lock-in">
    <img src="icons/logo.svg" alt="" width="64" height="64">
    <h2>Sổ vườn đang khoá</h2>
    <label><span>Nhập mã để mở</span><input id="lock-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8"></label>
    <p class="small bad" id="lock-msg" role="alert"></p>
    <button class="btn pri wide" id="lock-go">Mở sổ</button>
    <button type="button" class="link" id="lock-forgot">Quên mã?</button></form>`;
  const msg = d.querySelector('#lock-msg'), inp = /** @type {HTMLInputElement} */ (d.querySelector('#lock-pin'));
  d.oncancel = e => e.preventDefault(); // không đóng bằng nút Quay lại hay Esc
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (Date.now() < waitTill) { msg.textContent = `Nhập sai nhiều lần. Chờ ${Math.ceil((waitTill - Date.now()) / 1000)} giây rồi thử lại.`; return; }
    if (await checkPin(inp.value)) { wrong = 0; showing = false; d.close(); return; }
    wrong++; inp.value = '';
    if (wrong >= 5) { waitTill = Date.now() + 30e3; wrong = 0; msg.textContent = 'Nhập sai 5 lần. Chờ 30 giây rồi thử lại.'; }
    else msg.textContent = 'Sai mã. Thử lại.';
  };
  /** @type {HTMLElement} */ (d.querySelector('#lock-forgot')).onclick = () => {
    msg.innerHTML = `Mã chỉ lưu trên máy này, không ai lấy lại được. Muốn mở lại thì phải xoá sổ trên máy, rồi mở lại từ file sao lưu. <button type="button" class="btn sm danger" id="lock-wipe">Xoá sổ trên máy này</button>`;
    /** @type {HTMLElement} */ (d.querySelector('#lock-wipe')).onclick = async () => { if (await onForgot()) { showing = false; d.close(); } };
  };
  if (!d.open) d.showModal();
  inp.focus();
}

/** Khoá khi mở app, và khi quay lại app sau hơn 5 phút để máy chỗ khác */
export function initLock(onForgot) {
  showLock(onForgot);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MIN * 60e3) showLock(onForgot);
  });
}
export const lockStatus = () => lockSet() ? `Đang khoá bằng mã. App hỏi mã khi mở và khi quay lại sau hơn ${AWAY_MIN} phút.` : '';
