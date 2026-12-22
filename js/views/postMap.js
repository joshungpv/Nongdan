// Sơ đồ trụ: chọn lô, xem lô như lưới hàng × trụ, chạm một trụ để ghi bệnh, chết, trồng dặm, ảnh và giao việc.
// Trụ không có chuyện thì không lưu gì. Logic nằm ở js/posts.js.
import { S, byId, sorted, save, treeWord, cropName } from '../store.js';
import { esc, uid, today, fmtDate, fmtDM, num, toNum, sameName } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip } from '../ui.js';
import { photoPicker, thumb, fillThumbs } from '../photos.js';
import { plotField, bindPlotField } from './plotPick.js';
import { geoRow, geoClick, mapBlock } from './plotGeoView.js';
import { STATUS, statusName, issuesOf, JOBS, NEW_DAYS, postId, hasLayout, postsOf, postName, outside, isNew, counts, openJobs, savePost, removePost, jobsText } from '../posts.js';

export const title = 'Sơ đồ trụ';

const st = { plotId: '', big: false };
/** Mở sơ đồ của một lô (từ Cài đặt). */
export function showPlot(id) {
  st.plotId = id;
  if (location.hash === '#so-do') document.dispatchEvent(new Event('rerender'));
  else location.hash = '#so-do';
}

const word = p => treeWord(p?.crop);
const curPlot = () => byId('plots', st.plotId) || sorted('plots').find(hasLayout) || sorted('plots')[0];

// Ô nhập số hàng, số trụ mỗi hàng: dùng ở đây và trong biểu mẫu lô ở Cài đặt
export function layoutFields(p) {
  const w = word(p);
  return `<div class="g2">
      <label><span>Số hàng</span><input id="p-rows" inputmode="numeric" value="${esc(p.rows ? num(p.rows) : '')}" placeholder="VD: 40"></label>
      <label><span data-wl>Số ${w} mỗi hàng</span><input id="p-cols" inputmode="numeric" value="${esc(p.cols ? num(p.cols) : '')}" placeholder="VD: 50"></label>
      <label class="wide"><span>Hàng 1 nằm ở phía</span><input id="p-rowstart" value="${esc(p.rowStart || '')}" placeholder="VD: sát đường đi, gần cổng"></label>
    </div>
    <p class="small muted">Hàng dài ngắn khác nhau thì nhập số <span data-w>${w}</span> của hàng dài nhất, chỗ không có <span data-w>${w}</span> thì đánh dấu Chỗ trống.</p>
    <p class="small warn-text" data-lhint hidden></p>`;
}
/**
 * Số hàng × số trụ mỗi hàng khác số trụ của lô: nhắc ngay dưới ô (không chặn, vì hàng có thể dài ngắn khác nhau).
 * Số trụ lấy ở ô #p-trees nếu có (Cài đặt), không thì lấy của lô.
 */
export function layoutHint(b, p) {
  const el = b.querySelector('[data-lhint]');
  if (!el) return;
  const w = word(p), rows = Math.round(toNum(b.querySelector('#p-rows').value)) || 0, cols = Math.round(toNum(b.querySelector('#p-cols').value)) || 0;
  const tIn = b.querySelector('#p-trees'), trees = Math.round(toNum(tIn ? tIn.value : p.trees)) || 0;
  const diff = rows && cols && trees && rows * cols !== trees;
  el.hidden = !diff;
  el.textContent = diff ? `${num(rows)} hàng × ${num(cols)} ${w} = ${num(rows * cols)} ${w}, khác số ${w} của lô (${num(trees)}). Kiểm lại nếu gõ nhầm. Hàng dài ngắn khác nhau thì không sao.` : '';
}
/** Đọc các ô trên vào lô p. Trả về lời báo lỗi, hoặc '' khi được. */
export function readLayout(b, p) {
  const rows = Math.round(toNum(b.querySelector('#p-rows').value)) || 0;
  const cols = Math.round(toNum(b.querySelector('#p-cols').value)) || 0;
  if ((rows && !cols) || (!rows && cols)) return `Nhập cả số hàng và số ${word(p)} mỗi hàng`;
  if (rows > 500 || cols > 500) return 'Mỗi chiều tối đa 500. Lô lớn hơn thì chia thành nhiều lô.';
  p.rows = rows || ''; p.cols = cols || '';
  p.rowStart = b.querySelector('#p-rowstart').value.trim();
  if (rows && cols && !+p.trees) p.trees = rows * cols;
  return '';
}

export function render(root) {
  if (!S.plots.length) {
    root.innerHTML = `<div class="head"><h1>Sơ đồ trụ</h1></div><p class="empty">Chưa có lô nào. Thêm lô ở <a href="#cai-dat">Cài đặt</a> rồi quay lại đây.</p>`;
    return;
  }
  const p = curPlot();
  st.plotId = p.id;
  const plots = sorted('plots');
  root.innerHTML = `
  <div class="head"><h1>Sơ đồ trụ</h1></div>
  ${plots.length > 1 ? plotField('data-pick', [p.id], { style: 'margin-bottom:14px' }) : ''}
  ${hasLayout(p) ? mapCards(p) : setupCard(p)}
  ${jobsCard()}`;
  fillThumbs(root);
  bindPlotField(root, 'data-pick', () => [st.plotId]);
  bind(root, p);
}

function setupCard(p) {
  return `<article class="card" data-setup>
    <h2>${esc(p.name)}: chia hàng và ${word(p)}</h2>
    <p class="small">Nhập lô có bao nhiêu hàng, mỗi hàng bao nhiêu ${word(p)}. App vẽ sơ đồ để chạm vào từng ${word(p)} ghi bệnh, chết, trồng dặm hay giao việc. Không phải nhập từng ${word(p)}.</p>
    ${layoutFields(p)}
    <div class="row end"><button class="btn pri" data-setsave>Vẽ sơ đồ</button></div>
  </article>`;
}

function legend(p) {
  const c = counts(p.id);
  return `<div class="pm-legend">${STATUS.map(([k, n]) => `<span><i class="pm s-${k}"></i>${esc(n)}${c[k] ? ` <b>${num(c[k])}</b>` : ''}</span>`).join('')}
    <span><i class="pm s-benh new"></i>Viền đậm: ghi trong ${NEW_DAYS} ngày qua</span><span><i class="pm job"></i>Có việc chưa làm</span></div>`;
}

function grid(p) {
  const rows = +p.rows, cols = +p.cols, w = word(p), t = today();
  const at = new Map(postsOf(p.id).map(x => [`${x.row}:${x.col}`, x]));
  const head = `<div class="pm-row pm-top"><span class="pm-h"></span>${Array.from({ length: cols }, (_, i) => `<span class="pm-n">${i === 0 || (i + 1) % 5 === 0 ? i + 1 : ''}</span>`).join('')}</div>`;
  const out = [head];
  for (let r = 1; r <= rows; r++) {
    let line = `<div class="pm-row"><span class="pm-h">${r}</span>`;
    for (let c = 1; c <= cols; c++) {
      const x = at.get(`${r}:${c}`);
      if (!x) { line += `<button type="button" class="pm" data-r="${r}" data-c="${c}" aria-label="Hàng ${r}, ${w} ${c}"></button>`; continue; }
      const cls = `pm s-${x.status || 'none'}${isNew(x, t) ? ' new' : ''}${x.job && !x.jobDone ? ' job' : ''}`;
      const what = [statusName(x.status), x.note, x.job && !x.jobDone ? 'việc: ' + x.job : ''].filter(Boolean).join(', ');
      line += `<button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="Hàng ${r}, ${w} ${c}: ${esc(what)}" title="Hàng ${r}, ${w} ${c}: ${esc(what)}"></button>`;
    }
    out.push(line + '</div>');
  }
  return `<div class="pmap${st.big ? ' big' : ''}" role="group" aria-label="Sơ đồ ${esc(p.name)}">${out.join('')}</div>`;
}

function mapCards(p) {
  const w = word(p), list = postsOf(p.id).sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.updatedAt || 0) - (a.updatedAt || 0));
  const off = outside(p);
  return `<div class="grid pm-grid">
  <article class="card pm-card">
    <h2>${esc(p.name)} <button class="btn sm ghost more" data-layout>Sửa hàng, ${w}</button></h2>
    <p class="small muted">${esc(cropName(p.crop))} · ${num(p.rows)} hàng × ${num(p.cols)} ${w} = ${num(p.rows * p.cols)} ${w}${p.rowStart ? ` · hàng 1 ở ${esc(p.rowStart)}` : ''}</p>
    ${legend(p)}
    <div class="row pm-find">
      <label><span>Hàng</span><input id="pm-r" inputmode="numeric"></label>
      <label><span>${esc(w[0].toUpperCase() + w.slice(1))}</span><input id="pm-c" inputmode="numeric"></label>
      <button class="btn" data-find>Mở ${w}</button>
      <button class="btn ghost" data-size>${st.big ? 'Ô nhỏ lại' : 'Ô to hơn'}</button>
    </div>
    ${geoRow(p)}
    ${off.length ? `<p class="small warn-text">${num(off.length)} ${w} đã ghi nằm ngoài sơ đồ vì số hàng hay số ${w} vừa giảm: ${off.slice(0, 5).map(x => esc(postName(x, p.crop))).join('; ')}${off.length > 5 ? '…' : ''}. Tăng lại số hàng, số ${w} để thấy.</p>` : ''}
    ${mapBlock(p, () => grid(p))}
    <p class="small muted">Chạm vào một ${w} để ghi. ${w[0].toUpperCase() + w.slice(1)} không có chuyện thì để trống, không cần ghi.</p>
  </article>
  <article class="card">
    <h3>${w[0].toUpperCase() + w.slice(1)} đã ghi ở lô này</h3>
    ${list.length ? `<ul class="list">${list.slice(0, 40).map(x => `<li class="tap" data-open="${x.row}:${x.col}">${thumb((x.photoIds || [])[0], 'sm')}<div class="main"><b>${esc(postName(x, p.crop))}</b><span class="small muted">${[statusName(x.status), x.note, x.date ? fmtDate(x.date) : '', x.job ? (x.jobDone ? 'đã làm: ' : 'việc: ') + x.job : ''].filter(Boolean).map(esc).join(' · ')}</span></div>${x.status ? `<i class="pm s-${x.status}" aria-hidden="true"></i>` : ''}</li>`).join('')}</ul>${list.length > 40 ? `<p class="small muted">Còn ${num(list.length - 40)} ${w} nữa, tìm theo số hàng và ${w} ở trên.</p>` : ''}` : `<p class="muted">Chưa ghi ${w} nào.</p>`}
  </article>
  </div>`;
}

// Lô tiêu gọi trụ, lô khác gọi cây; lẫn cả hai thì "trụ, cây"
function jobsWord(jobs) {
  const ws = new Set(jobs.map(x => word(byId('plots', x.plotId))));
  return ws.size > 1 ? 'trụ, cây' : [...ws][0] || 'trụ';
}
function jobsCard() {
  const jobs = openJobs();
  if (!jobs.length) return '';
  return `<article class="card" style="margin-top:14px">
    <h3>Việc theo ${jobsWord(jobs)} chưa làm <span class="badge warn">${num(jobs.length)}</span></h3>
    <ul class="list">${jobs.slice(0, 50).map(x => { const p = byId('plots', x.plotId); return `<li><div class="main tap" data-jobopen="${esc(x.id)}"><b>${esc(p?.name || 'Lô')} · ${esc(postName(x, p?.crop))}: ${esc(x.job)}</b><span class="small muted">${x.workerId ? esc(byId('workers', x.workerId)?.name || '') : 'Chưa giao cho ai'}${x.note ? ' · ' + esc(x.note) : ''}</span></div><button class="btn sm" data-jobdone="${esc(x.id)}">Xong</button></li>`; }).join('')}</ul>
    <div class="row"><button class="btn" data-jobshare>Gửi danh sách cho người làm</button></div>
  </article>`;
}

function bind(root, p) {
  root.oninput = e => { const box = e.target.closest('[data-setup]'); if (box) layoutHint(box, p); };
  root.onclick = async e => {
    const pick = e.target.closest('[data-pick]');
    if (pick) { st.plotId = pick.dataset.pick; return render(root); }
    if (geoClick(e, p, { openPost, showPlot, rerender: () => render(root) })) return;
    const cell = e.target.closest('.pmap [data-r]');
    if (cell) return openPost(p, +cell.dataset.r, +cell.dataset.c);
    const li = e.target.closest('[data-open]');
    if (li) { const [r, c] = li.dataset.open.split(':').map(Number); return openPost(p, r, c); }
    const jo = e.target.closest('[data-jobopen]');
    if (jo) { const x = byId('posts', jo.dataset.jobopen); if (x) return openPost(byId('plots', x.plotId), x.row, x.col); }
    const jd = e.target.closest('[data-jobdone]');
    if (jd) { const x = byId('posts', jd.dataset.jobdone); if (x) { await savePost(byId('plots', x.plotId), x.row, x.col, { jobDone: true }); toast('Đã đánh dấu làm xong'); } return; }
    if (e.target.closest('[data-jobshare]')) return shareJobs();
    if (e.target.closest('[data-size]')) { st.big = !st.big; return render(root); }
    if (e.target.closest('[data-layout]')) return openLayout(p);
    if (e.target.closest('[data-find]')) {
      const r = Math.round(toNum(root.querySelector('#pm-r').value)), c = Math.round(toNum(root.querySelector('#pm-c').value));
      if (!(r >= 1 && r <= +p.rows && c >= 1 && c <= +p.cols)) return toast(`Lô này có hàng 1 tới ${p.rows}, ${word(p)} 1 tới ${p.cols}`);
      return openPost(p, r, c);
    }
    if (e.target.closest('[data-setsave]')) {
      const box = root.querySelector('[data-setup]');
      const q = { ...p };
      const err = readLayout(box, q);
      if (err) return toast(err);
      if (!hasLayout(q)) return toast(`Nhập số hàng và số ${word(p)} mỗi hàng`);
      await save('plots', q); toast('Đã vẽ sơ đồ');
    }
  };
}

function openLayout(p) {
  const q = { ...p };
  const b = sheet(`${p.name}: hàng và ${word(p)}`, `${layoutFields(q)}<div class="sh-foot"><button class="btn pri" data-save>Lưu</button></div>`);
  b.oninput = () => layoutHint(b, q);
  layoutHint(b, q);
  b.onclick = async e => {
    if (!e.target.closest('[data-save]')) return;
    const err = readLayout(b, q);
    if (err) return toast(err);
    if (!hasLayout(q)) return toast(`Nhập số hàng và số ${word(p)} mỗi hàng`);
    await save('plots', q); closeSheet(); toast('Đã lưu');
  };
}

async function shareJobs() {
  const text = jobsText();
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { /* máy không cho chép */ }
  if (!navigator.share) return toast(ok ? 'Đã chép danh sách. Mở Zalo, dán vào tin nhắn rồi gửi.' : 'Máy không cho chép hay chia sẻ.');
  try { await navigator.share({ title: 'Việc theo trụ', text }); }
  catch (err) { if (err?.name !== 'AbortError') toast(ok ? 'Không mở được chia sẻ. Đã chép: dán vào Zalo.' : 'Không mở được chia sẻ.'); }
}

/** Ghi một trụ. */
export function openPost(p, row, col) {
  const id = postId(p.id, row, col), old = byId('posts', id), w = word(p);
  const x = { status: '', note: '', date: today(), job: '', workerId: '', jobDone: false, photoIds: [], log: [], ...(old || {}) };
  const pk = photoPicker(x.photoIds, { max: 3, label: '+ Chụp ảnh' });
  const b = sheet(`${p.name} · ${postName({ row, col }, p.crop)}`, `
    <fieldset><legend>Tình trạng</legend><div class="chips">${chip('data-st', '', 'Không có chuyện', !x.status)}${STATUS.map(([k, n]) => chip('data-st', k, n, x.status === k)).join('')}</div></fieldset>
    <label><span>Ghi chú</span><input id="po-note" value="${esc(x.note)}" placeholder="VD: vàng lá từ gốc, đã phun 1 lần"></label>
    <div class="chips">${issuesOf(p.crop).map(n => chip('data-iss', n, n, false)).join('')}</div>
    <label><span>Ngày ghi</span><input id="po-date" type="date" value="${esc(x.date || today())}"></label>
    <fieldset><legend>Ảnh</legend>${pk.html()}</fieldset>
    <fieldset><legend>Việc cần làm ở ${w} này</legend>
      <input id="po-job" value="${esc(x.job)}" placeholder="VD: phun thuốc gốc" aria-label="Việc cần làm">
      <div class="chips">${JOBS.map(n => chip('data-job', n, n, false)).join('')}</div>
      <label><span>Giao cho</span><select id="po-worker"><option value="">Chưa giao</option>${sorted('workers').map(v => opt(v.id, v.name, x.workerId)).join('')}<option value="_new">+ Người làm mới…</option></select></label>
      <label hidden id="po-nw"><span>Tên người làm mới</span><input id="po-newworker" placeholder="VD: Chú Năm"></label>
      <label class="check"><input type="checkbox" id="po-done"${x.jobDone ? ' checked' : ''}> Đã làm xong</label>
    </fieldset>
    ${(x.log || []).length ? `<fieldset><legend>Đã ghi trước đây</legend><ul class="list">${[...x.log].reverse().map(l => `<li><div class="main"><b>${esc(fmtDM(l.date))} · ${esc(statusName(l.status))}</b>${l.note ? `<span class="small muted">${esc(l.note)}</span>` : ''}</div></li>`).join('')}</ul></fieldset>` : ''}
    <div class="sh-foot">${old ? '<button class="btn danger" data-del>Xoá ghi chép</button>' : ''}<button class="btn pri" data-save>Lưu</button></div>`);
  pk.bind(b);
  const d = b.closest('dialog');
  if (d) d.addEventListener('close', () => pk.discard(), { once: true });
  b.querySelector('#po-worker').onchange = e => { b.querySelector('#po-nw').hidden = e.target.value !== '_new'; };
  b.onclick = async e => {
    const s = e.target.closest('[data-st]');
    if (s) { x.status = s.dataset.st; b.querySelectorAll('[data-st]').forEach(c => c.setAttribute('aria-pressed', String(c === s))); return; }
    const iss = e.target.closest('[data-iss]');
    if (iss) {
      const n = b.querySelector('#po-note'), v = iss.dataset.iss;
      if (!n.value.includes(v)) n.value = n.value.trim() ? `${n.value.trim()}, ${v.toLocaleLowerCase('vi')}` : v;
      if (!x.status) { x.status = 'benh'; b.querySelectorAll('[data-st]').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.st === 'benh'))); }
      return;
    }
    const jb = e.target.closest('[data-job]');
    if (jb) { b.querySelector('#po-job').value = jb.dataset.job; b.querySelector('#po-done').checked = false; return; }
    if (e.target.closest('[data-del]')) {
      if (await ask(`Xoá ghi chép của ${postName({ row, col }, p.crop)}? ${w[0].toUpperCase() + w.slice(1)} sẽ trở lại bình thường trên sơ đồ.`)) { pk.discard(); await removePost(old); closeSheet(); toast('Đã xoá'); }
      return;
    }
    if (!e.target.closest('[data-save]')) return;
    const patch = {
      status: x.status,
      note: b.querySelector('#po-note').value.trim(),
      date: b.querySelector('#po-date').value || today(),
      job: b.querySelector('#po-job').value.trim(),
      workerId: b.querySelector('#po-worker').value,
      jobDone: b.querySelector('#po-done').checked,
    };
    if (patch.workerId === '_new') patch.workerId = await newWorker(b.querySelector('#po-newworker').value);
    const photoIds = await pk.commit({ postId: id });
    if (!patch.status && !patch.note && !patch.job && !photoIds.length) {
      if (old) await removePost({ ...old, photoIds: [] });
      closeSheet(); toast(old ? `Đã bỏ ghi chép, ${w} trở lại bình thường` : 'Không có gì để lưu');
      return;
    }
    await savePost(p, row, col, { ...patch, photoIds });
    closeSheet(); toast('Đã lưu');
  };
}

// Giao việc cho người chưa có trong Nhân công: tạo luôn, giá công điền sau ở mục Nhân công.
// Gõ trùng tên người đã có thì giao cho người đó, không tạo thêm (giống khi gõ người mới trong ca làm).
async function newWorker(name) {
  name = String(name || '').trim();
  if (!name) return '';
  const had = S.workers.find(x => sameName(x.name, name));
  if (had) { toast(`Đã có ${had.name} trong Nhân công, giao cho người này`); return had.id; }
  const w = { id: uid(), name, phone: '', rate: '', rateKg: '' };
  await save('workers', w);
  return w.id;
}
