// @ts-check
// Hết vụ mà chưa tạo vụ mới: chi phí, thu hoạch, tiền bán từ đó không vào vụ nào, Thu hoạch & bán và Chi phí vẫn mở vụ cũ.
// Hôm nay và Thu hoạch & bán nhắc tạo vụ kế, một lần bấm (dùng thử 29/12/2026: vụ hết 30/04, tới tháng 12 vẫn chưa có vụ mới).
import { S } from '../store.js';
import { esc, today, fmtDate, addDays, addMonths } from '../util.js';
import { openSeason, seasonGuess } from './settings.js';

/** Vụ cũ đã hết, hôm nay chưa thuộc vụ nào: trả { last, next } với next là vụ gợi ý nối tiếp vụ cũ. Không thì null. */
export function seasonGap(t = today()) {
  /** @type {any[]} */
  const all = /** @type {any} */ (S).seasons || [];
  if (!all.length || all.some(s => s.from <= t && t <= s.to)) return null;
  const last = [...all].sort((a, b) => String(b.to).localeCompare(String(a.to)))[0];
  if (!last.to || last.to > t) return null; // vụ sau chưa tới (đặt trước), không nhắc
  let from = addDays(last.to, 1);
  const end = (/** @type {string} */ f) => addDays(addMonths(f, 12), -1);
  while (end(from) < t) from = addMonths(from, 12);
  const to = end(from), y = from.slice(0, 4) === to.slice(0, 4) ? from.slice(0, 4) : `${from.slice(0, 4)}–${to.slice(0, 4)}`;
  // Giữ cách đặt tên của vụ cũ ("Vụ tiêu 2025–2026" thành "Vụ tiêu 2026–2027"), tên không có năm thì theo gợi ý của app
  const name = /\d{4}(\s*[–-]\s*\d{4})?/.test(last.name || '') ? String(last.name).replace(/\d{4}(\s*[–-]\s*\d{4})?/, y) : seasonGuess().name;
  return { last, next: { name, from, to } };
}

/** Dòng nhắc (thẻ ở Hôm nay, dòng nhỏ ở Thu hoạch & bán) */
export function seasonGapCard(card = true) {
  const g = seasonGap();
  if (!g) return '';
  const text = `${esc(g.last.name)} đã hết ngày ${fmtDate(g.last.to)}. Tạo ${esc(g.next.name)} (${fmtDate(g.next.from)} – ${fmtDate(g.next.to)}) để chi phí, thu hoạch, tiền bán từ ${fmtDate(g.next.from)} tính vào vụ mới.`;
  const btn = `<button class="btn sm pri" data-seasongap>Tạo ${esc(g.next.name)}</button>`;
  return card ? `<article class="card"><h2>Vụ mới</h2><p class="small">${text}</p><p class="row">${btn}</p></article>`
    : `<p class="small banner" style="margin:0 0 14px">${text} ${btn}</p>`;
}

/** Bấm nút: mở hộp Vụ mới điền sẵn vụ gợi ý, sửa được ngày trước khi lưu */
export function seasonGapClick(/** @type {any} */ e) {
  if (!e.target.closest('[data-seasongap]')) return false;
  const g = seasonGap();
  if (g) openSeason(null, g.next);
  return true;
}
