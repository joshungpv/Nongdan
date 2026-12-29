// Thống kê chi phí theo tuần, tháng, vụ
import { S, costs, byId, sorted, currentSeason, cropName, treeWord, plotWeights } from '../store.js';
import { esc, today, addDays, addMonths, weekStart, monthEnd, monthLabel, fmtDM, fmtDate, money, moneyShort, diffDays, num } from '../util.js';
import { catBars, cols } from '../ui.js';
import { openSeason } from './settings.js';
import { seasonResult } from '../youngPlots.js';
import { splitWord } from '../plotKg.js';

export const title = 'Chi phí';
const st = { mode: 'thang', anchor: today(), season: '', basis: 'use', allPlots: false };
// Tiền mỗi cây, trụ: dưới 100.000 đ ghi đủ số (1.700 đ), không làm tròn thành "2k"
// Tiền từng món: tiền trả nợ đại lý chia theo giá từng món nên ra số lẻ (3.652.968 đ). Làm tròn tới nghìn cho dễ đọc
const roundK = v => Math.abs(v) >= 1000 ? Math.round(v / 1000) * 1000 : Math.round(v);
const perTree = v => Math.abs(v) < 1e5 ? money(Math.round(v)) : moneyShort(v);

// Theo lô: chi phí Cả vườn (ca làm không chọn lô) chia vào mọi lô theo số cây, trụ, kể cả lô trồng xen cây khác,
// giống màn Thu hoạch & bán, để một lô không ra hai số ở hai màn.
export function plotRows(byPlot) {
  const rows = { ...byPlot }, shared = rows._all || 0, all = S.plots || [];
  if (!shared || !all.length) return { rows, shared: 0, split: null };
  delete rows._all;
  const split = plotWeights(all.map(p => p.id));
  for (const p of all) rows[p.id] = (rows[p.id] || 0) + shared * split.w[p.id];
  return { rows, shared, split };
}
function sharedNote(sh) {
  if (!sh.shared) return '';
  const w = splitWord(S.plots.map(p => p.id)), what = `Đã gồm chi phí Cả vườn (${money(Math.round(sh.shared))}, ca làm không chọn lô)`;
  if (S.plots.length < 2) return `<p class="small muted">${what}.</p>`;
  if (sh.split.byArea) return `<p class="small muted">${what}, chia cho các lô theo diện tích vì vườn có nhiều loại cây.</p>`;
  if (sh.split.byTrees) return `<p class="small muted">${what}, chia cho các lô theo số ${w}.</p>`;
  return `<p class="small muted">${what}, chia đều vì ${esc(sh.split.missing.map(id => byId('plots', id)?.name || '').join(', '))} chưa ghi số ${w}.</p>`;
}

function range() {
  if (st.mode === 'tuan') { const f = weekStart(st.anchor); return { from: f, to: addDays(f, 6), label: `Tuần ${fmtDM(f)} – ${fmtDM(addDays(f, 6))}` }; }
  if (st.mode === 'vu') {
    const s = byId('seasons', st.season) || currentSeason();
    if (!s) return null;
    st.season = s.id;
    return { from: s.from, to: s.to, label: `${s.name} (${fmtDate(s.from)} – ${fmtDate(s.to)})` };
  }
  const f = st.anchor.slice(0, 8) + '01';
  return { from: f, to: monthEnd(f), label: monthLabel(f) };
}
function prevRange(r) {
  if (st.mode === 'tuan') return { from: addDays(r.from, -7), to: addDays(r.to, -7) };
  if (st.mode === 'thang') { const f = addMonths(r.from, -1); return { from: f, to: monthEnd(f) }; }
  return null;
}

function trend(r) {
  const out = [];
  if (st.mode === 'tuan') {
    for (let i = 0; i < 7; i++) { const d = addDays(r.from, i); const c = costs(d, d, st.basis); out.push({ label: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'][i], value: c.total, text: c.total ? moneyShort(c.total) : '', cur: d === today() }); }
  } else if (st.mode === 'thang') {
    for (let i = 5; i >= 0; i--) { const f = addMonths(r.from, -i); const c = costs(f, monthEnd(f), st.basis); out.push({ label: 'T' + (+f.slice(5, 7)), value: c.total, text: c.total ? moneyShort(c.total) : '', cur: i === 0 }); }
  } else {
    let f = r.from.slice(0, 8) + '01';
    while (f <= r.to && out.length < 18) { const c = costs(f < r.from ? r.from : f, monthEnd(f) > r.to ? r.to : monthEnd(f), st.basis); out.push({ label: 'T' + (+f.slice(5, 7)), value: c.total, text: c.total ? moneyShort(c.total) : '', cur: f.slice(0, 7) === today().slice(0, 7) }); f = addMonths(f, 1); }
  }
  return out;
}

// Vụ đang xem có tiền bán thì cho thấy lời lỗ, bấm vào xem chi tiết
function saleCard() {
  const s = byId('seasons', st.season);
  if (!s) return '';
  const r = seasonResult(s);
  if (!r.revenue) return `<article class="card"><h3>Lời lỗ</h3><p class="muted small">Ghi thu hoạch và các lần bán để biết vụ này lời hay lỗ.</p><a class="btn sm" href="#thu-hoach">Thu hoạch & bán</a></article>`;
  return `<article class="card"><h3>Lời lỗ</h3><p class="big-num ${r.profit >= 0 ? 'good' : 'bad'}">${r.profit >= 0 ? 'Lời' : 'Lỗ'} ${money(Math.abs(r.profit))}</p>
    <p class="small muted">${r.crops.length > 1 ? 'Cả vườn: t' : 'T'}iền bán ${money(r.revenue)} trừ chi phí ${money(r.cost)}${r.young ? ` (không tính ${money(Math.round(r.young.cost))} chăm lô mới trồng chưa cho trái)` : ''}.</p>
    ${r.crops.length > 1 ? `<p class="small">${r.crops.map(g => `${esc(g.name)}: ${g.revenue ? `${g.profit >= 0 ? 'lời' : 'lỗ'} ${money(Math.abs(g.profit))}` : `chưa bán, đã chi ${money(g.cost)}`}`).join('. ')}.</p>` : ''}<a class="btn sm" href="#thu-hoach">Xem thu hoạch & bán</a></article>`;
}

export function render(root) {
  const r = range();
  const seg = (k, v, n) => `<button data-${k}="${v}" aria-pressed="${st[k === 'm' ? 'mode' : 'basis'] === v}">${n}</button>`;
  let body;
  if (!r) {
    body = `<p class="empty">Chưa có vụ nào. <button class="btn sm pri" data-newseason>Tạo vụ</button></p>`;
  } else {
    const c = costs(r.from, r.to, st.basis);
    const pr = prevRange(r);
    const pc = pr ? costs(pr.from, pr.to, st.basis).total : null;
    const delta = pc != null && pc > 0 ? Math.round((c.total - pc) / pc * 100) : null;
    const sh = plotRows(c.plots);
    const plots = Object.entries(sh.rows).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const items = Object.entries(c.items).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const days = Math.max(1, diffDays(r.from, r.to < today() ? r.to : today()) + 1);
    body = `
    <div class="grid">
      <article class="card">
        <p class="muted">${esc(r.label)}</p>
        <p class="big-num">${money(c.total)}</p>
        <p class="small muted">${delta == null ? '' : `${delta >= 0 ? 'Tăng' : 'Giảm'} ${Math.abs(delta)}% so với ${st.mode === 'tuan' ? 'tuần' : 'tháng'} trước · `}${st.basis === 'use' ? `${c.shifts} ca làm` : 'tiền mua hàng và trả công'}${st.mode === 'vu' ? ` · khoảng ${moneyShort(c.total / days)}/ngày` : ''}</p>
        ${catBars(c)}
      </article>
      <article class="card"><h3>${st.mode === 'tuan' ? 'Từng ngày' : 'Từng tháng'}</h3>${cols(trend(r))}</article>
      ${st.mode === 'vu' && st.basis === 'use' ? saleCard() : ''}
      ${st.basis === 'use' ? `<article class="card"><h3>Theo lô</h3>${plots.length ? `<ul class="list">${plots.slice(0, st.allPlots ? plots.length : 20).map(([id, v]) => { const p = byId('plots', id); return `<li><div class="main"><b>${esc(p?.name || 'Cả vườn')}</b>${p ? `<span class="small muted">${esc(cropName(p.crop))}${p.trees ? ` · ${num(+p.trees)} ${treeWord(p.crop)} · ${perTree(v / p.trees)}/${treeWord(p.crop)}` : ''}</span>` : '<span class="small muted">Ca làm không chọn lô</span>'}</div><span class="end">${money(v)}</span></li>`; }).join('')}</ul>${plots.length > 20 && !st.allPlots ? `<p class="row"><button class="btn sm" data-allplots>Xem hết ${plots.length} lô</button></p>` : ''}${sharedNote(sh)}` : '<p class="muted">Chưa có.</p>'}</article>` : ''}
      <article class="card"><h3>Tốn nhiều nhất</h3>${items.length ? `<ul class="list">${items.map(([id, v]) => `<li><span class="main">${esc(byId('items', id)?.name || '?')}</span><span class="end">${money(roundK(v))}</span></li>`).join('')}</ul>` : '<p class="muted">Chưa có phân thuốc, vật tư.</p>'}</article>
    </div>`;
  }
  root.innerHTML = `
  <div class="head"><h1>Chi phí</h1></div>
  <div class="row between" style="margin-bottom:14px">
    <div class="seg" role="group" aria-label="Khoảng thời gian">${seg('m', 'tuan', 'Tuần')}${seg('m', 'thang', 'Tháng')}${seg('m', 'vu', 'Vụ')}</div>
    ${st.mode === 'vu' ? `<div class="row"><select id="season" aria-label="Chọn vụ" style="width:auto">${sorted('seasons', 'from').reverse().map(s => `<option value="${s.id}"${s.id === st.season ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><button class="btn sm" data-newseason>+ Vụ</button></div>`
      : `<div class="row"><button class="icon" data-prev aria-label="Trước">‹</button><button class="btn sm" data-now>Hiện tại</button><button class="icon" data-next aria-label="Sau">›</button></div>`}
  </div>
  <div class="seg" role="group" aria-label="Cách tính" style="margin-bottom:14px">${seg('b', 'use', 'Theo lúc dùng')}${seg('b', 'cash', 'Theo tiền đã chi')}</div>
  ${body}
  <p class="note" style="margin-top:14px">"Theo lúc dùng" cộng phân thuốc đã dùng trong các ca làm (tính theo giá bình quân của hàng trong kho lúc làm ca) và tiền công phát sinh. "Theo tiền đã chi" cộng tiền đã trả khi mua hàng, tiền trả nợ đại lý và tiền đã trả công. Hàng mua chịu chỉ được cộng khi trả tiền.</p>`;

  root.onclick = e => {
    if (e.target.closest('[data-allplots]')) { st.allPlots = true; return render(root); }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.m) st.mode = b.dataset.m;
    else if (b.dataset.b) st.basis = b.dataset.b;
    else if (b.hasAttribute('data-prev')) st.anchor = st.mode === 'tuan' ? addDays(st.anchor, -7) : addMonths(st.anchor, -1);
    else if (b.hasAttribute('data-next')) st.anchor = st.mode === 'tuan' ? addDays(st.anchor, 7) : addMonths(st.anchor, 1);
    else if (b.hasAttribute('data-now')) st.anchor = today();
    else if (b.hasAttribute('data-newseason')) return openSeason();
    else return;
    render(root);
  };
  const sel = root.querySelector('#season');
  if (sel) sel.onchange = () => { st.season = sel.value; render(root); };
}
