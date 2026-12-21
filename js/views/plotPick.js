// Chọn lô cho vườn nhiều lô. Ít lô (tới 12) thì hiện hết dạng nút như cũ. Nhiều lô thì có ô gõ tên lô
// (gõ không dấu cũng được, VD "vuon 12"), dưới ô chỉ hiện lô đang chọn, lô dùng gần đây và lô khớp chữ gõ,
// để khỏi cuộn qua hàng trăm nút. Nút vẫn là nút cũ (cùng thuộc tính), nên form gọi tới không phải đổi cách bấm.
import { S, sorted } from '../store.js';
import { esc, num } from '../util.js';
import { chip } from '../ui.js';

export const MANY = 12;
const SHOW = 30;
export const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

/** Lô dùng gần đây: theo các ca làm mới sửa nhất. */
function recent(n = 8) {
  const out = [];
  const seen = new Set();
  const shifts = [...S.shifts].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  for (const s of shifts) {
    for (const id of s.plotIds || []) if (!seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= n) break;
  }
  return out.slice(0, n);
}

/** Các nút lô (không gồm ô tìm). sel: mã lô đang chọn; all: chữ của nút "Cả vườn", bỏ trống thì không có nút đó. */
function list(attr, sel, all, q) {
  const plots = sorted('plots');
  const head = all ? chip(attr, '', all, !sel.length) : '';
  if (plots.length <= MANY) return head + plots.map(p => chip(attr, p.id, p.name, sel.includes(p.id))).join('');
  const chosen = plots.filter(p => sel.includes(p.id));
  let rest;
  if (q) { const k = fold(q); rest = plots.filter(p => !sel.includes(p.id) && fold(p.name).includes(k)); }
  else { const r = recent().filter(id => !sel.includes(id)); rest = r.map(id => plots.find(p => p.id === id)).filter(Boolean); }
  const shownSel = chosen.slice(0, SHOW), more = chosen.length - shownSel.length;
  const note = q ? (rest.length ? (rest.length > SHOW ? `${num(rest.length)} lô khớp, đang hiện ${SHOW}. Gõ rõ hơn để thu hẹp.` : '') : 'Không có lô nào khớp.')
    : `Có ${num(plots.length)} lô. Gõ tên lô để tìm${rest.length ? ', dưới đây là lô dùng gần đây' : ''}.`;
  return head + shownSel.map(p => chip(attr, p.id, p.name, true)).join('')
    + (more > 0 ? `<span class="small muted">và ${num(more)} lô khác đã chọn</span>` : '')
    + rest.slice(0, SHOW).map(p => chip(attr, p.id, p.name, false)).join('')
    + (note ? `<p class="small muted plot-note">${esc(note)}</p>` : '');
}

/** Phần chọn lô: ô tìm (khi nhiều lô) và hộp nút. */
export function plotField(attr, sel, { all = '', style = '' } = {}) {
  const many = S.plots.length > MANY;
  return `${many ? `<input type="search" data-plotq="${attr}" placeholder="Gõ tên lô, VD: Vườn 12" aria-label="Tìm lô" autocomplete="off">` : ''}
    <div class="chips" data-plotlist="${attr}"${style ? ` style="${style}"` : ''}>${list(attr, sel, all, '')}</div>`;
}

/** Gắn ô tìm: gõ chữ thì vẽ lại hộp nút. getSel trả về mã lô đang chọn lúc gõ. */
export function bindPlotField(root, attr, getSel, { all = '' } = {}) {
  const q = root.querySelector(`[data-plotq="${attr}"]`);
  if (!q) return;
  q.oninput = () => { root.querySelector(`[data-plotlist="${attr}"]`).innerHTML = list(attr, getSel(), all, q.value); };
}
