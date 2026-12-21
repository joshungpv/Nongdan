// Lịch tháng, nhắc việc, đợt hoa và tuổi trái
import { S, CROPS, byId, sorted, save, remove, taskName, doneReminder, activeFlowers, fruitAge, harvestDate, cropName } from '../store.js';
import { esc, uid, today, parse, addDays, addMonths, fmtDay, fmtDate, monthLabel, diffDays, toNum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt } from '../ui.js';
import { taskIcon } from '../icons.js';
import { openShift } from './shiftForm.js';
import { plotNames } from './today.js';
import { planRow, planClick, openPlan } from './plan.js';
import { planDone } from '../store.js';
import { postJobsRow } from './setupCard.js';

export const title = 'Lịch';
const st = { month: today().slice(0, 8) + '01', sel: today() };

function eventsOn(d) {
  return {
    shifts: S.shifts.filter(s => s.date === d),
    rems: S.reminders.filter(r => r.date === d && !r.done),
    flo: S.flowers.filter(f => f.date === d),
    har: S.flowers.filter(f => !f.done && harvestDate(f) === d),
    plans: S.plans.filter(p => p.date === d)
  };
}

export function render(root) {
  const first = parse(st.month);
  const start = addDays(st.month, -((first.getDay() + 6) % 7));
  const t = today();
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i >= 35 && d.slice(0, 7) !== st.month.slice(0, 7)) break;
    const ev = eventsOn(d);
    const dots = [...new Set(ev.shifts.map(s => s.type))].map(tp => `<span class="dot t-${tp}"></span>`).join('') +
      (ev.rems.length ? '<span class="dot rem"></span>' : '') + (ev.plans.some(p => !planDone(p)) ? '<span class="dot plan"></span>' : '') + (ev.flo.length || ev.har.length ? '<span class="dot flo"></span>' : '');
    cells += `<button data-d="${d}" class="${d.slice(0, 7) !== st.month.slice(0, 7) ? 'out' : ''} ${d === t ? 'today' : ''}" aria-pressed="${d === st.sel}" aria-label="${fmtDate(d)}"><span>${+d.slice(8)}</span><span class="dots">${dots}</span></button>`;
  }
  const ev = eventsOn(st.sel);
  const rems = S.reminders.filter(r => !r.done).sort((a, b) => a.date.localeCompare(b.date));
  const flo = activeFlowers();

  root.innerHTML = `
  <div class="head"><h1>Lịch</h1><button class="btn" data-newflo>+ Đợt hoa</button><button class="btn" data-newrem>+ Nhắc việc</button><button class="btn pri" data-newplan>+ Việc dự kiến</button></div>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr))">
    <article class="card">
      <div class="row between"><button class="icon" data-prev aria-label="Tháng trước">‹</button><h2>${monthLabel(st.month)}</h2><button class="icon" data-next aria-label="Tháng sau">›</button></div>
      <div class="cal">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(w => `<span class="wd">${w}</span>`).join('')}${cells}</div>
      <p class="note">Chấm màu: ca làm theo loại việc · viền xanh: việc dự kiến · vàng cam: nhắc việc · vàng: ra hoa, ngày thu dự kiến</p>
    </article>
    <article class="card">
      <h2>${fmtDay(st.sel)}</h2>
      <ul class="list">
        ${ev.shifts.map(s => `<li class="tap" data-shift="${s.id}">${taskIcon(s.type)}<div class="main"><b>${esc(taskName(s.type))}</b><span class="small muted">${esc(plotNames(s))}</span></div></li>`).join('')}
        ${ev.plans.map(p => planRow(p, { showDate: false })).join('')}
        ${ev.rems.map(r => `<li><span class="dot" style="background:var(--warn)"></span><div class="main"><b>${esc(r.title)}</b>${r.every ? `<span class="small muted">Lặp lại mỗi ${r.every} ngày</span>` : ''}</div><button class="btn sm" data-done="${r.id}">Xong</button></li>`).join('')}
        ${ev.flo.map(f => `<li><span class="dot" style="background:#d4a017"></span><div class="main"><b>Ra hoa: ${esc(byId('plots', f.plotId)?.name || 'Cả vườn')}</b></div></li>`).join('')}
        ${ev.har.map(f => `<li><span class="dot" style="background:#d4a017"></span><div class="main"><b>Dự kiến thu: ${esc(byId('plots', f.plotId)?.name || 'Cả vườn')}</b></div></li>`).join('')}
      </ul>
      ${!ev.shifts.length && !ev.rems.length && !ev.flo.length && !ev.har.length && !ev.plans.length ? '<p class="muted">Không có gì ngày này.</p>' : ''}
      <div class="row"><button class="btn sm" data-addshift>+ Ca làm ngày này</button><button class="btn sm" data-newplan>+ Việc dự kiến ngày này</button><button class="btn sm" data-newrem>+ Nhắc việc ngày này</button></div>
    </article>
    <article class="card">
      <h2>Nhắc việc</h2>
      ${rems.length ? `<ul class="list">${rems.map(r => `<li class="tap" data-rem="${r.id}"><div class="main"><b>${esc(r.title)}</b><span class="small muted">${fmtDay(r.date)}${r.every ? ` · mỗi ${r.every} ngày` : ''}${r.plotId ? ' · ' + esc(byId('plots', r.plotId)?.name || '') : ''}</span></div>${r.date < today() ? '<span class="badge low">Quá hạn</span>' : ''}<button class="btn sm" data-done="${r.id}">Xong</button></li>`).join('')}</ul>` : '<p class="muted">Chưa có nhắc việc.</p>'}
      ${postJobsRow() ? `<ul class="list">${postJobsRow()}</ul>` : ''}
    </article>
    <article class="card">
      <h2>Đợt hoa, tuổi trái</h2>
      ${flo.length ? `<ul class="list">${flo.map(f => { const left = diffDays(today(), harvestDate(f)); return `<li class="tap" data-flo="${f.id}"><div class="main"><b>${esc(byId('plots', f.plotId)?.name || 'Cả vườn')} · ${fruitAge(f)} ngày tuổi</b><span class="small muted">Ra hoa ${fmtDate(f.date)} · dự kiến thu ${fmtDate(harvestDate(f))}${f.note ? ' · ' + esc(f.note) : ''}</span></div><span class="badge ${left <= 7 ? 'warn' : ''}">${left > 0 ? 'Còn ' + left + ' ngày' : 'Tới ngày thu'}</span></li>`; }).join('')}</ul>` : '<p class="muted">Ghi ngày ra hoa (xổ nhụy) để app tính tuổi trái và ngày thu dự kiến.</p>'}
    </article>
  </div>`;

  root.onclick = async e => {
    if (planClick(e)) return;
    const b = e.target.closest('button, li.tap');
    if (!b) return;
    if (b.dataset.d) { st.sel = b.dataset.d; return render(root); }
    if (b.hasAttribute('data-prev')) { st.month = addMonths(st.month, -1); return render(root); }
    if (b.hasAttribute('data-next')) { st.month = addMonths(st.month, 1); return render(root); }
    if (b.dataset.done) { e.stopPropagation(); await doneReminder(byId('reminders', b.dataset.done)); return toast('Đã đánh dấu xong'); }
    if (b.hasAttribute('data-newrem')) return openReminder(null, b.closest('.card') ? st.sel : today());
    if (b.hasAttribute('data-newflo')) return openFlower();
    if (b.hasAttribute('data-newplan')) return openPlan(null, b.closest('.card') ? st.sel : today());
    if (b.hasAttribute('data-addshift')) return openShift(null, { date: st.sel });
    if (b.dataset.shift) return openShift(byId('shifts', b.dataset.shift));
    if (b.dataset.rem) return openReminder(byId('reminders', b.dataset.rem));
    if (b.dataset.flo) return openFlower(byId('flowers', b.dataset.flo));
  };
}

export function openReminder(rem, date = today()) {
  const isNew = !rem;
  const r = rem ? { ...rem } : { id: uid(), title: '', date, every: '', plotId: '' };
  const b = sheet(isNew ? 'Nhắc việc mới' : 'Sửa nhắc việc', `
    <label><span>Việc cần nhớ</span><input id="r-title" value="${esc(r.title)}" placeholder="VD: Phun phòng nấm lô B"></label>
    <div class="g2">
      <label><span>Ngày</span><input id="r-date" type="date" value="${esc(r.date)}"></label>
      <label><span>Lặp lại mỗi (ngày)</span><input id="r-every" inputmode="numeric" value="${esc(r.every)}" placeholder="Để trống nếu một lần"></label>
      <label><span>Lô</span><select id="r-plot"><option value="">Cả vườn</option>${sorted('plots').map(p => opt(p.id, p.name, r.plotId)).join('')}</select></label>
    </div>
    <p class="note">App nhắc trên màn hình Hôm nay khi bà con mở app. Muốn điện thoại tự báo, đặt thêm báo thức trên máy.</p>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-del]') && await ask('Xoá nhắc việc này?')) { await remove('reminders', r.id); closeSheet(); return; }
    if (!e.target.closest('[data-save]')) return;
    r.title = b.querySelector('#r-title').value.trim();
    if (!r.title) return toast('Nhập việc cần nhớ');
    r.date = b.querySelector('#r-date').value || today();
    r.every = Math.max(0, Math.round(toNum(b.querySelector('#r-every').value))) || '';
    r.plotId = b.querySelector('#r-plot').value;
    r.done = false;
    await save('reminders', r); closeSheet(); toast('Đã lưu nhắc việc');
  };
}

export function openFlower(fl) {
  const isNew = !fl;
  const firstPlot = sorted('plots')[0];
  const f = fl ? { ...fl } : { id: uid(), plotId: firstPlot?.id || '', date: today(), days: CROPS[firstPlot?.crop || 'khac'].days, note: '' };
  const b = sheet(isNew ? 'Ghi đợt ra hoa' : 'Sửa đợt hoa', `
    <div class="g2">
      <label><span>Lô</span><select id="f-plot"><option value="">Cả vườn</option>${sorted('plots').map(p => opt(p.id, `${p.name} (${cropName(p.crop)})`, f.plotId)).join('')}</select></label>
      <label><span>Ngày ra hoa (xổ nhụy)</span><input id="f-date" type="date" value="${esc(f.date)}"></label>
      <label><span>Số ngày tới lúc thu</span><input id="f-days" inputmode="numeric" value="${esc(f.days)}"></label>
    </div>
    <p class="note">Số ngày tới lúc thu là số gợi ý theo loại cây. Mỗi giống, mỗi vườn khác nhau, bà con sửa theo kinh nghiệm.</p>
    <label><span>Ghi chú</span><input id="f-note" value="${esc(f.note)}" placeholder="VD: giống Ri6, ra hoa đợt 2"></label>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button><button class="btn" data-harv>Đã thu xong</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.querySelector('#f-plot').onchange = e => { const p = byId('plots', e.target.value); if (p && isNew) b.querySelector('#f-days').value = (CROPS[p.crop] || CROPS.khac).days; };
  b.onclick = async e => {
    if (e.target.closest('[data-del]') && await ask('Xoá đợt hoa này?')) { await remove('flowers', f.id); closeSheet(); return; }
    if (e.target.closest('[data-harv]')) { await save('flowers', { ...f, done: true }); closeSheet(); return toast('Đã đánh dấu thu xong'); }
    if (!e.target.closest('[data-save]')) return;
    f.plotId = b.querySelector('#f-plot').value;
    f.date = b.querySelector('#f-date').value || today();
    f.days = Math.round(toNum(b.querySelector('#f-days').value)) || 0;
    f.note = b.querySelector('#f-note').value.trim();
    await save('flowers', f); closeSheet(); toast('Đã lưu đợt hoa');
  };
}
