// Công thức pha phân thuốc
import { TASKS, byId, sorted, save, remove, itemAvg } from '../store.js';
import { esc, uid, num, money, toNum, sum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt } from '../ui.js';
import { taskIcon } from '../icons.js';
import { openShare, openPaste } from '../recipeShare.js';

export const title = 'Công thức';
const cost = r => sum(r.lines || [], l => toNum(l.qty) * itemAvg(l.itemId));

export function render(root) {
  const list = sorted('recipes');
  root.innerHTML = `
  <div class="head"><h1>Công thức pha</h1><button class="btn" data-paste>Dán công thức</button><button class="btn pri" data-new>+ Công thức</button></div>
  <p class="sub">Lưu cách pha cho một bình, một phuy hay một trăm cây. Khi ghi ca làm, chọn công thức và số bình, app tự tính lượng dùng và trừ kho. Mở một công thức để gửi cho nhà khác; nhận được thì bấm Dán công thức.</p>
  <div class="grid" style="margin-top:14px">${list.length ? list.map(r => `
    <article class="card tap" data-r="${r.id}" style="cursor:pointer">
      <h3>${taskIcon(r.task || 'khac')} ${esc(r.name)}</h3>
      <p class="small muted">Cho mỗi ${esc(r.unit || 'bình')} · khoảng ${money(cost(r))}</p>
      <ul class="list small">${(r.lines || []).map(l => { const it = byId('items', l.itemId); return `<li><span class="main">${esc(it?.name || '(đã xoá)')}</span><span class="end">${num(l.qty)} ${esc(it?.unit || '')}</span></li>`; }).join('')}</ul>
      ${r.note ? `<p class="small">${esc(r.note)}</p>` : ''}
    </article>`).join('') : '<p class="empty">Chưa có công thức nào.</p>'}</div>`;
  root.onclick = e => {
    if (e.target.closest('[data-new]')) return openRecipe();
    if (e.target.closest('[data-paste]')) return openPaste('recipe');
    const c = e.target.closest('[data-r]');
    if (c) openRecipe(byId('recipes', c.dataset.r));
  };
}

export function openRecipe(rec) {
  const isNew = !rec;
  const r = rec ? structuredClone(rec) : { id: uid(), name: '', task: 'phun', unit: 'bình 200 lít', lines: [{ itemId: '', qty: '' }], note: '' };
  const b = sheet(isNew ? 'Công thức mới' : 'Sửa công thức');
  const draw = () => {
    b.innerHTML = `
    <label><span>Tên công thức</span><input data-k="name" value="${esc(r.name)}" placeholder="VD: Phun rệp sáp"></label>
    <div class="g2">
      <label><span>Dùng cho việc</span><select data-k="task">${TASKS.map(t => opt(t.id, t.name, r.task)).join('')}</select></label>
      <label><span>Tính cho mỗi</span><input data-k="unit" value="${esc(r.unit)}" placeholder="bình 200 lít, 100 cây…"></label>
    </div>
    <fieldset><legend id="rc-unit">Thành phần cho mỗi ${esc(r.unit || 'bình')}</legend>
      <div class="stack">${r.lines.map((l, i) => `<div class="line" data-i="${i}">
        <select data-f="itemId" aria-label="Vật tư"><option value="">Chọn vật tư…</option>${sorted('items').map(x => opt(x.id, `${x.name} (${x.unit})`, l.itemId)).join('')}</select>
        <input data-f="qty" inputmode="decimal" value="${esc(l.qty)}" placeholder="Lượng" aria-label="Lượng">
        <button type="button" class="icon" data-rm="${i}" aria-label="Bỏ dòng">✕</button></div>`).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-add>+ Thêm thành phần</button></div>
    </fieldset>
    <label><span>Ghi chú</span><textarea data-k="note" placeholder="Thời điểm phun, lưu ý…">${esc(r.note)}</textarea></label>
    <p class="note" id="rc-cost">Ước tính mỗi ${esc(r.unit || 'bình')}: ${money(cost(r))}</p>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button><button class="btn" data-rsend>Gửi cho nhà khác</button>'}<button class="btn pri" data-save>Lưu</button></div>`;
  };
  b.oninput = e => {
    const el = e.target;
    if (el.dataset.k) r[el.dataset.k] = el.value;
    const row = el.closest('[data-i]');
    if (row && el.dataset.f) r.lines[+row.dataset.i][el.dataset.f] = el.value;
    // Tiền ước tính và tên đơn vị đổi ngay khi chọn vật tư, gõ lượng, đổi "Tính cho mỗi"
    const u = r.unit || 'bình';
    b.querySelector('#rc-unit').textContent = `Thành phần cho mỗi ${u}`;
    b.querySelector('#rc-cost').textContent = `Ước tính mỗi ${u}: ${money(cost(r))}`;
  };
  b.onclick = async e => {
    if (e.target.closest('[data-add]')) { r.lines.push({ itemId: '', qty: '' }); return draw(); }
    if (e.target.closest('[data-rsend]')) return openShare('recipe', rec);
    const rm = e.target.closest('[data-rm]');
    if (rm) { r.lines.splice(+rm.dataset.rm, 1); return draw(); }
    if (e.target.closest('[data-del]') && await ask(`Xoá công thức "${r.name}"?`)) { await remove('recipes', r.id); closeSheet(); return toast('Đã xoá'); }
    if (e.target.closest('[data-save]')) {
      if (!r.name.trim()) return toast('Nhập tên công thức');
      r.lines = r.lines.filter(l => l.itemId && toNum(l.qty) > 0).map(l => ({ itemId: l.itemId, qty: toNum(l.qty) }));
      await save('recipes', r); closeSheet(); toast('Đã lưu công thức');
    }
  };
  draw();
}
