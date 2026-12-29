// Nhật ký ca làm
import * as db from '../db.js';
import { S, TASKS, byId, sorted, taskName, shiftTotal } from '../store.js';
import { esc, today, fmtDay, money, monthLabel, sum, num } from '../util.js';
import { taskIcon } from '../icons.js';
import { opt } from '../ui.js';
import { openShift } from './shiftForm.js';
import { plotNames } from './today.js';

export const title = 'Nhật ký';
const PAGE = 100;
const f = { month: today().slice(0, 7), plot: '', type: '', q: '', limit: PAGE };
const urls = {};

export function render(root) {
  let list = S.shifts.filter(s => (!f.month || s.date.startsWith(f.month)) && (!f.type || s.type === f.type) && (!f.plot || (s.plotIds || []).includes(f.plot)));
  if (f.q) { const q = f.q.toLowerCase(); list = list.filter(s => (s.note + ' ' + s.weather + ' ' + taskName(s.type)).toLowerCase().includes(q)); }
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0));
  // Sổ lớn: hiện từng phần 100 ca, bấm Xem thêm để hiện tiếp
  const groups = {};
  for (const s of list.slice(0, f.limit || PAGE)) (groups[s.date] ||= []).push(s);

  root.innerHTML = `
  <div class="head"><h1>Nhật ký ca làm</h1><button class="btn acc" data-new>+ Thêm ca</button></div>
  <div class="g2" style="margin-bottom:12px">
    <label><span>Tháng</span><select id="f-month"><option value="">Mọi tháng</option>${months().map(m => opt(m, monthLabel(m + '-01'), f.month)).join('')}</select></label>
    <label><span>Lô</span><select id="f-plot"><option value="">Tất cả lô</option>${sorted('plots').map(p => opt(p.id, p.name, f.plot)).join('')}</select></label>
    <label><span>Việc</span><select id="f-type"><option value="">Tất cả việc</option>${TASKS.map(t => opt(t.id, t.name, f.type)).join('')}</select></label>
    <label><span>Tìm trong ghi chú</span><input id="f-q" type="search" value="${esc(f.q)}" placeholder="VD: rệp, vàng lá"></label>
  </div>
  <p class="sub">${f.month ? monthLabel(f.month + '-01') + ': ' : ''}${list.length} ca · ${money(sum(list, shiftTotal))}</p>
  ${list.length ? Object.entries(groups).map(([d, arr]) => `<h3 class="day-h">${fmtDay(d)}</h3><ul class="list">${arr.map(row).join('')}</ul>`).join('')
    : '<p class="empty">Chưa có ca làm nào khớp. Bấm "Thêm ca" để ghi.</p>'}
  ${list.length > (f.limit || PAGE) ? `<p class="row" style="justify-content:center"><button class="btn" data-more>Xem thêm (còn ${num(list.length - (f.limit || PAGE))} ca)</button></p>` : ''}`;

  root.querySelector('#f-month').onchange = e => { f.month = e.target.value; f.limit = PAGE; render(root); };
  root.querySelector('#f-plot').onchange = e => { f.plot = e.target.value; f.limit = PAGE; render(root); };
  root.querySelector('#f-type').onchange = e => { f.type = e.target.value; f.limit = PAGE; render(root); };
  root.querySelector('#f-q').onchange = e => { f.q = e.target.value.trim(); f.limit = PAGE; render(root); };
  root.onclick = e => {
    if (e.target.closest('[data-new]')) return openShift(null);
    if (e.target.closest('[data-more]')) { f.limit = (f.limit || PAGE) + PAGE; return render(root); }
    const s = e.target.closest('[data-shift]');
    if (s) openShift(byId('shifts', s.dataset.shift));
  };
  loadThumbs(root);
}

// Chọn tháng bằng danh sách "Tháng 12/2026": ô tháng của trình duyệt hiện theo ngôn ngữ máy (iPhone tiếng Anh ghi "December 2026")
// và trên Safari iPhone rộng hơn cột nên chồng lên ô bên cạnh.
export function months() {
  const set = new Set(S.shifts.map(s => (s.date || '').slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m)));
  const [y, m] = today().split('-').map(Number);
  // Từ tháng 1 năm trước tới tháng này, để xem lại cả năm trước
  for (let i = 0; i < 12 + m; i++) { const x = new Date(y, m - 1 - i, 1); set.add(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
  if (f.month) set.add(f.month);
  return [...set].sort().reverse();
}

function row(s) {
  const mats = (s.materials || []).map(l => { const it = byId('items', l.itemId); return it ? `${it.name} ${num(l.qty)} ${it.unit || ''}` : ''; }).filter(Boolean).join(', ');
  const ppl = (s.labor || []).length;
  return `<li class="tap" data-shift="${s.id}">${taskIcon(s.type)}<div class="main">
    <b>${esc(taskName(s.type))} · ${esc(plotNames(s))}</b>
    <span class="small muted">${[s.weather, ppl ? ppl + ' người' : '', mats, s.by ? 'ghi ở ' + s.by : ''].filter(Boolean).map(esc).join(' · ')}</span>
    ${s.note ? `<span class="small">${esc(s.note)}</span>` : ''}
    ${(s.photoIds || []).length ? `<div class="thumbs" data-thumbs="${s.id}"></div>` : ''}
  </div><span class="end">${money(shiftTotal(s))}</span></li>`;
}

async function loadThumbs(root) {
  for (const box of root.querySelectorAll('[data-thumbs]')) {
    const s = byId('shifts', box.dataset.thumbs);
    let h = '';
    for (const id of (s.photoIds || []).slice(0, 4)) {
      if (!urls[id]) { const p = await db.get('photos', id); if (p?.blob) urls[id] = URL.createObjectURL(p.blob); }
      if (urls[id]) h += `<img src="${urls[id]}" alt="">`;
    }
    box.innerHTML = h || '<span class="small muted">Ảnh chỉ có ở máy đã chụp (file sao lưu không kèm ảnh)</span>';
  }
}
