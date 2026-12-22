// Hộp thoại, thông báo nhỏ và các mảnh giao diện dùng chung
import { $, esc, moneyShort, groupMoney } from './util.js';
import { CATS } from './store.js';

// Hộp thoại mở bằng showModal nằm trên mọi thứ khác, nên lời nhắc phải nằm trong hộp đang mở mới thấy được.
const openDialog = () => ['#ask', '#panel', '#sheet'].map(s => $(s)).find(d => d?.open);
// Đưa lời nhắc về chỗ cũ trước khi một hộp thoại thay nội dung, để không bị xoá mất.
export const parkToast = () => { const t = $('#toast'); if (t && t.parentElement !== document.body) document.body.append(t); };

/** Thời gian hiện thông báo: 2,8 giây, thêm theo độ dài chữ, tối đa 8 giây */
export const toastMs = msg => Math.min(8000, 2800 + Math.max(0, String(msg || '').length - 40) * 50);

export function toast(msg) {
  const t = $('#toast'), d = openDialog();
  if (d) { if (t.parentElement !== d) d.append(t); } else parkToast();
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(t._h);
  // Thông báo dài (VD nhắc cất file sao lưu) để lâu hơn cho kịp đọc, tối đa 8 giây
  t._h = setTimeout(() => t.classList.remove('on'), toastMs(msg));
}

// Mở một tấm "sheet" (trượt từ dưới lên trên điện thoại). Trả về phần thân để gắn nội dung.
export function sheet(title, body = '') {
  const d = $('#sheet');
  parkToast();
  d.innerHTML = `<div class="sh-head"><h2>${esc(title)}</h2><button type="button" class="icon" data-close aria-label="Đóng">✕</button></div><div class="sh-body">${body}</div>`;
  d.querySelector('[data-close]').onclick = () => d.close();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d.querySelector('.sh-body');
}
export const closeSheet = () => { const d = $('#sheet'); if (d.open) d.close(); };

// Hỏi lại trước khi xoá (thay cho confirm của trình duyệt)
export function ask(msg, ok = 'Xoá', danger = true) {
  return new Promise(res => {
    const d = $('#ask');
    parkToast();
    d.innerHTML = `<p>${esc(msg)}</p><div class="row end"><button type="button" class="btn" data-a="0">Thôi</button><button type="button" class="btn ${danger ? 'danger' : 'pri'}" data-a="1">${esc(ok)}</button></div>`;
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; d.close(); res(b.dataset.a === '1'); };
    d.oncancel = () => res(false);
    d.showModal();
  });
}

// Hỏi với nhiều lựa chọn. opts: [{label, kind: 'pri'|'danger'|''}]. Trả về số thứ tự nút bấm, bấm ra ngoài hay Esc là -1.
// Nút đầu tiên luôn là "không làm gì", để không có nút "Thôi" mà bấm vẫn làm.
export function choose(msg, opts) {
  return new Promise(res => {
    const d = $('#ask');
    parkToast();
    d.innerHTML = `<p>${esc(msg)}</p><div class="col-btns">${opts.map((o, i) => `<button type="button" class="btn wide ${o.kind || ''}" data-a="${i}">${esc(o.label)}</button>`).join('')}</div>`;
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; d.close(); res(+b.dataset.a); };
    d.oncancel = () => res(-1);
    d.showModal();
  });
}

export function catBars(c) {
  const max = Math.max(...CATS.map(k => c[k[0]]), 1);
  return `<div class="bars">${CATS.map(([k, n]) => `<div class="bar-row"><span>${n}</span><div class="bar"><i class="c-${k}" style="width:${(c[k] / max * 100).toFixed(1)}%"></i></div><b>${moneyShort(c[k])}</b></div>`).join('')}</div>`;
}

export function cols(data, cls = '') {
  // data: [{label, value, text, cur}]
  const max = Math.max(...data.map(d => d.value), 1);
  return `<div class="cols ${cls}">${data.map(d => `<div class="${d.cur ? 'cur' : ''}"><div class="col-t"><i style="height:${(d.value / max * 100).toFixed(1)}%">${d.text ? `<b>${esc(d.text)}</b>` : ''}</i></div><span>${esc(d.label)}</span></div>`).join('')}</div>`;
}

export const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(label)}</option>`;
export const chip = (attr, v, label, on) => `<button type="button" class="chip" ${attr}="${esc(v)}" aria-pressed="${on ? 'true' : 'false'}">${esc(label)}</button>`;

// Đọc ảnh, thu nhỏ còn cạnh dài 1280px rồi nén JPEG cho nhẹ máy
export async function shrinkImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || file), 'image/jpeg', 0.8));
  } catch (e) { return file; } finally { URL.revokeObjectURL(url); }
}

// Ô có data-money: thêm dấu chấm hàng nghìn ngay khi gõ (chạy trước các xử lý của biểu mẫu)
export function moneyTyping(/** @type {Event} */ e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (!el || !el.matches || !el.matches('input[data-money]')) return;
  const g = groupMoney(el.value, el.selectionStart ?? el.value.length);
  if (!g) return;
  el.value = g.value;
  try { el.setSelectionRange(g.caret, g.caret); } catch { /* ô không cho đặt con trỏ */ }
}
