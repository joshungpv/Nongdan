// Kế hoạch: lên lịch việc trước, xem cả năm theo tháng, so chi phí dự kiến với thực tế
import { S, TASKS, byId, sorted, save, remove, quietly, costs, itemAvg, cropName,
  planDone, planShift, planTitle, planCost, plansIn } from '../store.js';
import { esc, uid, today, monthEnd, fmtDay, fmtDate, money, moneyShort, numIn, toNum, toMoney, sum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip } from '../ui.js';
import { taskIcon } from '../icons.js';
import { openShift } from './shiftForm.js';
import { PLAN_TEMPLATES, templateDates } from '../planTemplates.js';
import { openAsk, cropOf } from '../ask.js';
import { plotField, bindPlotField, MANY } from './plotPick.js';

export const title = 'Kế hoạch';
const st = { year: +today().slice(0, 4), open: null };
const pad = n => String(n).padStart(2, '0');
const monthFrom = (y, m) => `${y}-${pad(m)}-01`;
const plotText = p => p.plotIds?.length ? p.plotIds.map(id => byId('plots', id)?.name || '?').join(', ') : 'Cả vườn';

// Một dòng việc dự kiến, dùng chung cho màn Kế hoạch, Lịch và Hôm nay
export function planRow(p, { showDate = true } = {}) {
  const t = today();
  const done = planDone(p);
  const cost = planCost(p);
  const badge = done ? '<span class="badge">Đã làm</span>'
    : p.date < t ? '<span class="badge low">Trễ hạn</span>'
      : p.date === t ? '<span class="badge warn">Hôm nay</span>' : '';
  return `<li class="tap ${done ? 'done' : ''}" data-plan="${p.id}">${taskIcon(p.type)}
    <div class="main"><b>${esc(planTitle(p))}</b><span class="small muted">${showDate ? fmtDay(p.date) + ' · ' : ''}${esc(plotText(p))}${cost ? ' · dự kiến ' + moneyShort(cost) : ''}</span></div>
    ${badge}${done ? '' : `<button class="btn sm" data-doplan="${p.id}">Làm</button>`}</li>`;
}

// Bấm "Làm": mở ca làm điền sẵn việc, lô, vật tư; lưu xong thì việc dự kiến thành "Đã làm"
export function doPlan(p) {
  openShift(null, {
    date: today(), type: p.type, plotIds: [...(p.plotIds || [])],
    materials: (p.materials || []).filter(l => l.itemId), note: planTitle(p) + (p.note ? ' · ' + p.note : ''), planId: p.id
  });
}

// Xử lý bấm trên dòng việc dự kiến. Trả về true nếu đã xử lý.
export function planClick(e) {
  const d = e.target.closest('[data-doplan]');
  if (d) { e.stopPropagation(); const p = byId('plans', d.dataset.doplan); if (p) doPlan(p); return true; }
  const r = e.target.closest('[data-plan]');
  if (r) { const p = byId('plans', r.dataset.plan); if (p) openPlan(p); return true; }
  return false;
}

export function render(root) {
  const y = st.year;
  const yPlans = plansIn(`${y}-01-01`, `${y}-12-31`);
  const t = today();
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const from = monthFrom(y, m), to = monthEnd(from);
    const list = yPlans.filter(p => p.date <= to && p.date >= from);
    const plan = sum(list, planCost);
    const actual = from <= t ? costs(from, to).total : 0;
    months.push({ m, from, to, list, plan, actual });
  }
  const totalPlan = sum(months, x => x.plan);
  const actualToDate = sum(months, x => x.actual);
  const planToDate = sum(yPlans.filter(p => p.date <= t), planCost);
  const doneN = yPlans.filter(planDone).length;
  const late = yPlans.filter(p => !planDone(p) && p.date < t).length;
  const curM = +t.slice(5, 7);
  if (st.open == null) st.open = y === +t.slice(0, 4) ? curM : 1;
  const maxV = Math.max(1, ...months.map(x => Math.max(x.plan, x.actual)));

  root.innerHTML = `
  <div class="head"><h1>Kế hoạch</h1><button class="btn" data-tpl>Lập theo mẫu</button><button class="btn pri" data-new>+ Việc dự kiến</button></div>
  <div class="row between" style="margin-bottom:12px"><button class="icon" data-y="-1" aria-label="Năm trước">‹</button><h2 style="margin:0">Năm ${y}</h2><button class="icon" data-y="1" aria-label="Năm sau">›</button></div>
  ${yPlans.length ? `
  <div class="grid">
    <article class="card">
      <h2>Tổng quan năm ${y}</h2>
      <div class="kpis">
        <div><span class="small muted">Việc dự kiến</span><b>${yPlans.length}</b><span class="small muted">đã làm ${doneN}${late ? ` · <span class="bad">trễ ${late}</span>` : ''}</span></div>
        <div><span class="small muted">Chi phí dự kiến cả năm</span><b>${money(totalPlan)}</b></div>
        <div><span class="small muted">Tới hôm nay: dự kiến / thực tế</span><b>${moneyShort(planToDate)} / ${moneyShort(actualToDate)}</b></div>
      </div>
      <div class="pva" role="table" aria-label="Chi phí dự kiến và thực tế theo tháng">
        ${months.map(x => `<div role="row" class="${x.m === curM && y === +t.slice(0, 4) ? 'cur' : ''}"><span role="cell">T${x.m}</span>
          <span role="cell" class="bars2"><i class="p" style="width:${(x.plan / maxV * 100).toFixed(1)}%"></i><i class="a" style="width:${(x.actual / maxV * 100).toFixed(1)}%"></i></span>
          <span role="cell" class="small">${x.plan || x.actual ? `${moneyShort(x.plan)} / ${x.from <= t ? moneyShort(x.actual) : '–'}` : ''}</span></div>`).join('')}
      </div>
      <p class="note"><i class="key p"></i> dự kiến <i class="key a"></i> thực tế (theo vật tư đã dùng và tiền công trong Nhật ký)</p>
    </article>
  </div>
  <div class="months">
    ${months.map(x => `<details class="card month" ${st.open === x.m ? 'open' : ''} data-m="${x.m}">
      <summary><b>Tháng ${x.m}</b><span class="small muted">${x.list.length ? `${x.list.length} việc${x.plan ? ' · ' + moneyShort(x.plan) : ''}` : 'Chưa có việc'}</span></summary>
      ${x.list.length ? `<ul class="list">${x.list.map(p => planRow(p)).join('')}</ul>` : ''}
      <button class="btn sm" data-newm="${x.m}">+ Việc tháng ${x.m}</button>
    </details>`).join('')}
  </div>` : `
  <article class="card empty-plan">
    <p><b>Chưa có kế hoạch cho năm ${y}.</b></p>
    <p class="muted">Lên lịch trước các việc như tưới, bón phân, phun thuốc, thu hoạch cho từng lô. Tới ngày, app nhắc trên màn hình Hôm nay, bấm "Làm" là ghi thành ca làm.</p>
    <div class="row"><button class="btn pri" data-tpl>Lập kế hoạch theo mẫu</button><button class="btn" data-new>+ Việc dự kiến</button></div>
    <p class="note">Có sẵn mẫu cả năm cho cà phê, tiêu, sầu riêng. Chép vào rồi sửa theo vườn mình.</p>
  </article>`}`;

  root.querySelectorAll('details.month').forEach(d => d.addEventListener('toggle', () => { if (d.open) st.open = +d.dataset.m; }));
  root.onclick = e => {
    if (planClick(e)) return;
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.y) { st.year += +b.dataset.y; st.open = null; return render(root); }
    if (b.hasAttribute('data-new')) return openPlan(null, defaultDate());
    if (b.dataset.newm) return openPlan(null, dateInMonth(+b.dataset.newm));
    if (b.hasAttribute('data-tpl')) return openTemplate();
  };
}

function dateInMonth(m) {
  const t = today(), from = monthFrom(st.year, m);
  return t.slice(0, 7) === from.slice(0, 7) ? t : from;
}
const defaultDate = () => st.year === +today().slice(0, 4) ? today() : `${st.year}-01-01`;

// ---------- Thêm / sửa việc dự kiến ----------
export function openPlan(existing, date = today()) {
  const isNew = !existing;
  const p = existing ? { ...structuredClone(existing), labor: numIn(existing.labor), other: numIn(existing.other) } : { id: uid(), date, type: 'bon', title: '', plotIds: [], materials: [], labor: '', other: '', note: '', shiftId: '' };
  p.materials ||= []; p.plotIds ||= [];
  const body = sheet(isNew ? 'Việc dự kiến' : 'Sửa việc dự kiến');
  const lineCost = l => (+toNum(l.qty) || 0) * itemAvg(l.itemId);
  const est = () => sum(p.materials, lineCost) + toMoney(p.labor) + toMoney(p.other);
  const sh = planShift(p);

  function draw() {
    body.innerHTML = `
    ${sh ? `<p class="banner">Đã làm: ghi thành ca làm ngày ${fmtDate(sh.date)}. <button type="button" class="btn sm" data-openshift>Xem ca làm</button></p>` : ''}
    <div class="g2">
      <label><span>Ngày dự kiến</span><input type="date" data-k="date" value="${esc(p.date)}"></label>
      <label><span>Tên việc (không bắt buộc)</span><input data-k="title" value="${esc(p.title)}" placeholder="VD: Bón phân đầu mùa mưa"></label>
    </div>
    <fieldset><legend>Việc làm</legend><div class="chips">${TASKS.map(t => chip('data-type', t.id, t.name, p.type === t.id)).join('')}</div></fieldset>
    <fieldset><legend>Lô</legend>${plotField('data-plot', p.plotIds, { all: 'Cả vườn' })}</fieldset>
    <fieldset><legend>Vật tư dự kiến dùng</legend>
      <div class="lines">${p.materials.map((l, i) => {
        const it = byId('items', l.itemId);
        return `<div class="line" data-i="${i}">
          <select data-m="itemId" aria-label="Vật tư"><option value="">Chọn vật tư…</option>${sorted('items').map(x => opt(x.id, x.name, l.itemId)).join('')}</select>
          <input data-m="qty" inputmode="decimal" placeholder="Số lượng" value="${esc(l.qty)}" aria-label="Số lượng">
          <button type="button" class="icon" data-rm="${i}" aria-label="Bỏ dòng này">✕</button>
          ${it ? `<span class="u" style="grid-column:1/-1">${esc(it.unit || '')} · khoảng ${money(lineCost(l))}</span>` : ''}
        </div>`;
      }).join('')}</div>
      ${S.items.length ? '<button type="button" class="btn sm" data-addm>+ Vật tư</button>' : '<p class="note">Chưa có vật tư trong Kho. Thêm hàng ở mục Kho để tính chi phí dự kiến.</p>'}
    </fieldset>
    <div class="g2">
      <label><span>Tiền công dự kiến</span><input data-money data-k="labor" inputmode="numeric" value="${esc(p.labor)}" placeholder="VD: 600.000"></label>
      <label><span>Chi phí khác dự kiến</span><input data-money data-k="other" inputmode="numeric" value="${esc(p.other)}" placeholder="VD: dầu, thuê máy"></label>
    </div>
    <p class="buy-total">Chi phí dự kiến: <b id="p-est">${money(est())}</b></p>
    <label><span>Ghi chú</span><input data-k="note" value="${esc(p.note)}" placeholder="VD: chờ mưa đủ ẩm mới bón"></label>
    <button type="button" class="btn sm ask-btn" data-askai>Hỏi Google, Claude, Gemini</button>
    <div class="sh-foot">
      ${isNew ? '' : '<button type="button" class="btn danger" data-del>Xoá</button>'}
      ${isNew || sh ? '' : `<button type="button" class="btn" data-markdone>${p.done ? 'Chưa làm' : 'Đánh dấu đã làm'}</button>`}
      ${sh ? '' : '<button type="button" class="btn" data-do>Lưu và ghi ca làm</button>'}
      <button type="button" class="btn pri" data-save>Lưu</button>
    </div>`;
    bindPlotField(body, 'data-plot', () => p.plotIds, { all: 'Cả vườn' });
  }
  const refreshEst = () => { const el = body.querySelector('#p-est'); if (el) el.textContent = money(est()); };

  body.oninput = e => {
    const el = e.target;
    if (el.dataset.k) { p[el.dataset.k] = el.value; if (el.dataset.k === 'labor' || el.dataset.k === 'other') refreshEst(); }
    const line = el.closest('.line');
    if (line && el.dataset.m === 'qty') { p.materials[+line.dataset.i].qty = el.value; refreshEst(); }
  };
  body.onchange = e => {
    const el = e.target, line = el.closest('.line');
    if (line && el.dataset.m === 'itemId') { p.materials[+line.dataset.i].itemId = el.value; draw(); }
  };

  async function store() {
    if (!p.date) { toast('Chọn ngày dự kiến'); return false; }
    p.title = String(p.title || '').trim();
    p.note = String(p.note || '').trim();
    p.labor = toMoney(p.labor); p.other = toMoney(p.other);
    p.materials = p.materials.filter(l => l.itemId).map(l => ({ itemId: l.itemId, qty: toNum(l.qty) }));
    await save('plans', p);
    return true;
  }

  body.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-askai')) {
      return openAsk({ crop: cropOf(p.plotIds), plotIds: p.plotIds, type: p.type, month: +String(p.date || today()).slice(5, 7),
        items: (p.materials || []).map(l => byId('items', l.itemId)?.name).filter(Boolean) });
    }
    if (b.dataset.type) { p.type = b.dataset.type; return draw(); }
    if (b.dataset.plot !== undefined) {
      const id = b.dataset.plot;
      if (!id) p.plotIds = [];
      else p.plotIds = p.plotIds.includes(id) ? p.plotIds.filter(x => x !== id) : [...p.plotIds, id];
      return draw();
    }
    if (b.hasAttribute('data-addm')) { p.materials.push({ itemId: '', qty: '' }); return draw(); }
    if (b.dataset.rm) { p.materials.splice(+b.dataset.rm, 1); return draw(); }
    if (b.hasAttribute('data-openshift')) return openShift(sh);
    if (b.hasAttribute('data-del')) { if (await ask('Xoá việc dự kiến này? Ca làm đã ghi (nếu có) vẫn giữ nguyên.')) { await remove('plans', p.id); closeSheet(); toast('Đã xoá việc dự kiến'); } return; }
    if (b.hasAttribute('data-markdone')) { p.done = !p.done; if (await store()) { closeSheet(); toast(p.done ? 'Đã đánh dấu đã làm' : 'Đã chuyển về chưa làm'); } return; }
    if (b.hasAttribute('data-do')) { if (await store()) doPlan(p); return; }
    if (b.hasAttribute('data-save')) { if (await store()) { closeSheet(); toast('Đã lưu việc dự kiến'); } }
  };
  draw();
}

// ---------- Lập kế hoạch theo mẫu ----------
export function openTemplate() {
  const plots = sorted('plots');
  const first = plots.find(x => PLAN_TEMPLATES[x.crop]);
  const y0 = +today().slice(0, 4);
  const f = { crop: first?.crop || 'ca_phe', plotIds: [], skipPast: true, year: Math.max(st.year, y0) };
  const pick = () => { f.plotIds = plots.filter(x => x.crop === f.crop).map(x => x.id); };
  pick();
  const body = sheet('Lập kế hoạch cả năm theo mẫu');
  const items = () => {
    const t = today();
    return tpl().list.filter(x => !f.skipPast || x.date >= t);
  };
  // Đợt hoa còn theo dõi của các lô đang chọn (Cả vườn: mọi lô cùng cây)
  const tpl = () => {
    const ids = f.plotIds.length ? f.plotIds : plots.filter(x => x.crop === f.crop).map(x => x.id);
    return templateDates(f.crop, f.year, S.flowers.filter(x => !x.done && (ids.includes(x.plotId) || !x.plotId)));
  };
  // Cuối năm còn ít việc: gợi ý luôn năm sau
  if (f.year === y0 && items().length < 3) f.year = y0 + 1;

  function draw() {
    const list = items();
    body.innerHTML = `
    <p class="note">Mẫu là lịch chăm sóc gợi ý theo mùa ở Tây Nguyên, Đông Nam Bộ. Chép vào kế hoạch rồi bấm từng việc để sửa ngày, thêm vật tư và chi phí theo vườn mình.</p>
    <fieldset><legend>Năm</legend><div class="chips">${[y0, y0 + 1].map(y => chip('data-year', y, `Năm ${y}`, f.year === y)).join('')}</div></fieldset>
    <fieldset><legend>Cây trồng</legend><div class="chips">${Object.keys(PLAN_TEMPLATES).map(c => chip('data-crop', c, cropName(c), f.crop === c)).join('')}</div></fieldset>
    <fieldset><legend>Áp cho lô</legend>${plots.length > MANY ? plotField('data-plot', f.plotIds, { all: 'Cả vườn' }) : `<div class="chips">${chip('data-plot', '', 'Cả vườn', !f.plotIds.length)}${plots.map(x => chip('data-plot', x.id, `${x.name} (${cropName(x.crop)})`, f.plotIds.includes(x.id))).join('')}</div>`}</fieldset>
    <label class="check"><input type="checkbox" data-skip ${f.skipPast ? 'checked' : ''}> Bỏ các việc có ngày đã qua</label>
    ${(fl => fl ? `<p class="note">Ngày đã dời theo đợt hoa ${fmtDate(fl.date)}${fl.plotId ? ' của ' + esc(byId('plots', fl.plotId)?.name || '') : ''}: thu dự kiến ${fmtDate(fl.harvest)}, khớp với Lịch.</p>` : '')(tpl().flower)}
    <h3>${list.length} việc sẽ thêm</h3>
    <ul class="list compact">${list.map(x => `<li>${taskIcon(x.type)}<div class="main"><b>${esc(x.title)}</b><span class="small muted">${fmtDay(x.date)}${x.note ? ' · ' + esc(x.note) : ''}</span></div></li>`).join('') || '<li class="muted">Không còn việc nào trong năm này. Chọn năm ${y0 + 1} ở trên, hoặc bỏ dấu "Bỏ các việc có ngày đã qua".</li>'}</ul>
    <div class="sh-foot"><button type="button" class="btn" data-close2>Thôi</button><button type="button" class="btn pri" data-apply ${list.length ? '' : 'disabled'}>Thêm ${list.length} việc vào kế hoạch</button></div>`;
    bindPlotField(body, 'data-plot', () => f.plotIds, { all: 'Cả vườn' });
  }
  body.onchange = e => { if (e.target.matches('[data-skip]')) { f.skipPast = e.target.checked; draw(); } };
  body.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.year) { f.year = +b.dataset.year; return draw(); }
    if (b.dataset.crop) { f.crop = b.dataset.crop; pick(); return draw(); }
    if (b.dataset.plot !== undefined) {
      const id = b.dataset.plot;
      if (!id) f.plotIds = [];
      else f.plotIds = f.plotIds.includes(id) ? f.plotIds.filter(x => x !== id) : [...f.plotIds, id];
      return draw();
    }
    if (b.hasAttribute('data-close2')) return closeSheet();
    if (b.hasAttribute('data-apply')) {
      const list = items();
      const key = `${f.crop}-${f.year}`;
      const same = S.plans.some(p => p.tpl === key && String(p.plotIds) === String(f.plotIds));
      if (same && !await ask(`Lô này đã có kế hoạch mẫu ${cropName(f.crop).toLowerCase()} năm ${f.year}. Vẫn thêm nữa?`, 'Thêm', false)) return;
      st.year = f.year; st.open = null;
      await quietly(async () => {
        for (const x of list) await save('plans', { id: uid(), date: x.date, type: x.type, title: x.title, note: x.note || '', plotIds: [...f.plotIds], materials: [], labor: 0, other: 0, shiftId: '', tpl: key });
      });
      closeSheet();
      toast(`Đã thêm ${list.length} việc vào kế hoạch năm ${f.year}`);
    }
  };
  draw();
}
