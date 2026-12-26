// Vị trí lô trên Sơ đồ trụ: đo 3 trụ góc bằng GPS, rồi "Tôi đang ở trụ nào?" khi đi trong vườn.
// Lưu và đo ở js/plotGeo.js, toán ở js/geoGrid.js. Vị trí chỉ nằm trên máy này.
import { treeWord } from '../store.js';
import { esc, num } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { counts, postsOf } from '../posts.js';
import { POINTS, SECONDS, geoOf, gridOf, geoStale, setPoint, dropPoint, clearGeo, measure, follow, geoError } from '../plotGeo.js';
import { gridWarnings, nearest, plantedArea, fmtM, fmtArea } from '../geoGrid.js';
import { shapeSvg, shapeNote, gardenSvg, shapedPlots, pickAt } from './plotShape.js';

const up = s => s[0].toUpperCase() + s.slice(1);
/** GPS báo sai số lớn hơn chừng này (mét) thì nhắc đo lại trụ đó. */
const WEAK = 15;

/** Ba trụ cần đứng đo của lô p: tên gọi, hàng r và trụ c mặc định (góc lô). */
function points(p) {
  const w = treeWord(p.crop), r = +p.rows, c = +p.cols;
  return {
    a: { name: `${up(w)} đầu hàng 1`, r: 1, c: 1, step: 1 },
    b: { name: `${up(w)} cuối hàng 1`, r: 1, c, step: -1 },
    c: { name: `${up(w)} đầu hàng cuối`, r, c: 1, step: 1 },
  };
}

/**
 * Trụ sẽ đứng đo cho mỗi góc. Đo rồi thì giữ trụ đã đo. Chưa đo mà góc lô là Chỗ trống (lô vạt góc) thì lấy trụ
 * có thật gần góc nhất cùng hàng, đi vào trong lô (dùng thử 26/12/2026: app bảo đứng ở chỗ không có trụ).
 */
export function standAt(p, chosen = {}) {
  const pts = points(p), g = geoOf(p.id) || {}, stale = geoStale(p), cols = +p.cols;
  const blank = new Set(postsOf(p.id).filter(x => x.status === 'trong').map(x => `${x.row}:${x.col}`));
  /** @type {Record<string, { r: number, c: number, moved: boolean, auto: boolean }>} */
  const out = {};
  for (const k of POINTS) {
    const d = pts[k];
    let c = chosen[k] || (!stale && g[k]?.c) || 0, auto = false;
    if (!c) { c = d.c; while (blank.has(`${d.r}:${c}`) && c + d.step >= 1 && c + d.step <= cols) { c += d.step; auto = true; } }
    out[k] = { r: d.r, c, moved: c !== d.c, auto };
  }
  return out;
}

/** Một dòng trên thẻ sơ đồ: chưa đo thì mời đo, đo rồi thì khoảng cách, diện tích và nút Tôi đang ở trụ nào. */
export function geoRow(p) {
  if (!(+p.rows >= 2 && +p.cols >= 2)) return '';
  const w = treeWord(p.crop), g = geoOf(p.id), G = gridOf(p), done = g ? POINTS.filter(k => g[k]).length : 0;
  if (G && !geoStale(p)) {
    const area = plantedArea(G, counts(p.id).trong);
    return `<div class="pm-geo" data-geo-row>
      <p class="small muted">Theo vị trí đã đo: ${w} cách nhau ${fmtM(G.postGap)}, hàng cách nhau ${fmtM(G.rowGap)}, diện tích trồng khoảng ${fmtArea(area)}.</p>
      <div class="row"><button class="btn pri sm" data-geo-where>Tôi đang ở ${w} nào?</button><button class="btn ghost sm" data-geo-measure>Đo lại vị trí</button></div>
      ${modeBar()}
    </div>`;
  }
  const note = g && geoStale(p) ? `Lô đã đổi số hàng hay số ${w} sau khi đo. Đo lại 3 ${w} để app biết đang ở ${w} nào.`
    : done ? `Đã đo ${done} trên 3 ${w}. Đo nốt để app biết đang ở ${w} nào.`
      : `Đứng ở 3 ${w} góc lô bấm đo, mỗi ${w} khoảng ${SECONDS} giây. Sau đó đi trong vườn, app báo đang ở gần ${w} nào.`;
  return `<div class="pm-geo" data-geo-row>
    <p class="small muted">${note}</p>
    <div class="row"><button class="btn sm" data-geo-measure>${done ? 'Đo tiếp vị trí lô' : 'Đo vị trí lô'}</button></div>
  </div>`;
}

// Cách xem sơ đồ: lưới hàng × trụ, hình thật của lô, hay cả vườn. here: chỗ đang đứng khi bật theo dõi.
const mv = { mode: 'grid', here: null, stop: null };
const MODES = [['grid', 'Lưới'], ['shape', 'Hình thật'], ['garden', 'Cả vườn']];
function stopFollow() { mv.stop?.(); mv.stop = null; mv.here = null; }

function modeBar() {
  const modes = MODES.filter(([k]) => k !== 'garden' || shapedPlots().length > 1);
  return `<div class="chips" role="group" aria-label="Cách xem sơ đồ">${modes.map(([k, n]) => `<button type="button" class="chip" data-geo-mode="${k}" aria-pressed="${mv.mode === k}">${n}</button>`).join('')}</div>`;
}

/** Phần vẽ sơ đồ: lưới (gridHtml) hay hình thật, tuỳ cách xem đang chọn. */
export function mapBlock(p, gridHtml) {
  const ok = gridOf(p) && !geoStale(p);
  if (!ok || mv.mode === 'grid') { stopFollow(); if (!ok) mv.mode = 'grid'; return gridHtml(); }
  const me = `<div class="row"><button class="btn sm${mv.stop ? ' pri' : ''}" data-geo-me>${mv.stop ? 'Thôi hiện chỗ tôi đứng' : 'Hiện chỗ tôi đứng'}</button></div>`;
  if (mv.mode === 'garden') return `<div class="ps-box" data-shape>${gardenSvg(mv.here)}</div><p class="small muted">Phía bắc ở trên. Chỉ có lô đã đo vị trí. Chạm vào một lô để xem lô đó.</p>${me}`;
  return `<div class="ps-box" data-shape>${shapeSvg(p, mv.here)}</div>${shapeNote(p)}${me}`;
}

function drawShape(root, p) {
  const box = root.querySelector('[data-shape]');
  if (!box) return stopFollow();
  box.innerHTML = mv.mode === 'garden' ? gardenSvg(mv.here) : shapeSvg(p, mv.here);
}

/**
 * Gắn vào onclick của Sơ đồ trụ. Trả về true khi đã xử lý cú bấm.
 * ctx: openPost(p, hàng, trụ) mở một trụ để ghi, showPlot(id) đổi lô, rerender() vẽ lại màn.
 */
export function geoClick(e, p, ctx) {
  if (e.target.closest('[data-geo-measure]')) { openMeasure(p); return true; }
  if (e.target.closest('[data-geo-where]')) { openWhere(p, ctx.openPost); return true; }
  const m = e.target.closest('[data-geo-mode]');
  if (m) { mv.mode = m.dataset.geoMode; ctx.rerender(); return true; }
  const pl = e.target.closest('.pshape [data-plot]');
  if (pl) { mv.mode = 'shape'; ctx.showPlot(pl.dataset.plot); return true; }
  const dot = e.target.closest('.pshape [data-r]');
  if (dot) { ctx.openPost(p, +dot.dataset.r, +dot.dataset.c); return true; }
  const svg = e.target.closest('.pshape');
  if (svg && mv.mode === 'shape') {
    const r = svg.getBoundingClientRect(), vb = svg.viewBox?.baseVal;
    if (r.width && vb?.width) {
      const at = pickAt(p, (e.clientX - r.left) * vb.width / r.width, (e.clientY - r.top) * vb.height / r.height);
      if (at) ctx.openPost(p, at.row, at.col);
    }
    return true;
  }
  if (e.target.closest('[data-geo-me]')) {
    if (mv.stop) { stopFollow(); ctx.rerender(); return true; }
    const root = e.target.closest('#view') || document;
    mv.stop = follow(pt => {
      if (!root.querySelector('[data-shape]')) return stopFollow();
      mv.here = pt; drawShape(root, p);
    }, err => { stopFollow(); toast(geoError(err)); ctx.rerender(); });
    ctx.rerender();
    return true;
  }
  return false;
}

/** Tấm đo 3 trụ. */
export function openMeasure(p) {
  const w = treeWord(p.crop), pts = points(p);
  /** @type {Record<string, number>} */
  const chosen = {}; // trụ người dùng tự chọn đứng thay góc lô
  let other = ''; // góc đang mở ô chọn trụ khác
  const b = sheet(`${p.name}: đo vị trí lô`, '');
  let run = null; // lần đo đang chạy: { k, stop }
  const stop = () => { const r = run; run = null; r?.stop(); };
  b.closest('dialog')?.addEventListener('close', stop, { once: true });

  const draw = (state = '') => {
    const g = geoOf(p.id) || {}, G = gridOf(p), stale = geoStale(p), st = standAt(p, chosen);
    b.innerHTML = `
      <p class="small">Đứng sát gốc từng ${w} dưới đây, bấm Đo và giữ máy yên khoảng ${SECONDS} giây. Để màn hình sáng. Lần đầu máy hỏi cho lấy vị trí thì chọn Cho phép.${p.rowStart ? ` Hàng 1 ở ${esc(p.rowStart)}.` : ''}</p>
      <ul class="list">${POINTS.map((k, i) => {
        const x = stale ? null : g[k], busy = run?.k === k, at = st[k];
        const info = x ? `Đã đo, GPS sai khoảng ${num(Math.round(x.acc))} m${x.acc > WEAK ? ': hơi yếu, nên ra chỗ thoáng đo lại' : ''}` : 'Chưa đo';
        const moved = at.moved ? (at.auto ? ` (${w} ${num(pts[k].c)} là chỗ trống)` : ` (thay ${w} ${num(pts[k].c)})`) : '';
        return `<li><div class="main"><b>${i + 1}. ${esc(pts[k].name)}</b><span class="small muted">Hàng ${num(at.r)}, ${w} ${num(at.c)}${esc(moved)} · ${esc(info)}</span>
          ${other === k ? `<label class="small">Đứng ở ${w} số (cùng hàng ${num(at.r)}) <input type="number" inputmode="numeric" min="1" max="${+p.cols}" data-col="${k}" value="${at.c}" style="width:5em"></label>`
            : run ? '' : `<button type="button" class="btn ghost sm" data-other="${k}" style="padding-left:0">Đứng ${w} khác</button>`}</div>
          <button class="btn sm${x ? ' ghost' : ' pri'}" data-m="${k}"${run && !busy ? ' disabled' : ''}>${busy ? 'Dừng' : x ? 'Đo lại' : 'Đo'}</button></li>`;
      }).join('')}</ul>
      <p class="small" data-mstate aria-live="polite">${esc(state)}</p>
      ${G && !stale ? `<p class="small">Đo xong: ${w} cách nhau ${fmtM(G.postGap)}, hàng cách nhau ${fmtM(G.rowGap)}.</p>${gridWarnings(G).map(t => `<p class="small warn-text">${esc(t)}</p>`).join('')}` : ''}
      <p class="small muted">Đây là vị trí chính xác của vườn nên chỉ lưu trên máy này: không nằm trong file sao lưu, không gửi lên Google Sheets hay tài khoản. Đổi máy thì đo lại.</p>
      <div class="sh-foot">${geoOf(p.id) ? '<button class="btn danger" data-geo-clear>Xoá vị trí lô</button>' : ''}<button class="btn pri" data-mdone>Xong</button></div>`;
  };
  draw();

  b.onchange = async e => {
    const inp = e.target.closest('[data-col]');
    if (!inp) return;
    const k = inp.dataset.col, c = Math.round(+inp.value), cur = standAt(p, chosen);
    const clash = POINTS.some(j => j !== k && cur[j].r === cur[k].r && cur[j].c === c);
    if (!(c >= 1 && c <= +p.cols) || clash) return draw(clash ? `Hai ${w} đo phải khác nhau. Chọn ${w} khác.` : `Chọn ${w} từ 1 tới ${num(+p.cols)}.`);
    other = '';
    if (c === cur[k].c) return draw();
    chosen[k] = c;
    const had = !!geoOf(p.id)?.[k];
    if (had) await dropPoint(p.id, /** @type {any} */ (k));
    draw(had ? `Đổi sang hàng ${num(cur[k].r)}, ${w} ${num(c)}: bấm Đo để đo lại ${w} này.` : '');
  };

  b.onclick = async e => {
    if (e.target.closest('[data-mdone]')) { stop(); closeSheet(); return; }
    const o = e.target.closest('[data-other]');
    if (o) { other = o.dataset.other; draw(); b.querySelector(`[data-col="${other}"]`)?.focus(); return; }
    if (e.target.closest('[data-geo-clear]')) {
      stop();
      if (await ask(`Xoá vị trí đã đo của ${p.name}? Sơ đồ và các ${w} đã ghi vẫn giữ nguyên.`, 'Xoá vị trí')) { await clearGeo(p.id); toast('Đã xoá vị trí lô'); }
      return draw();
    }
    const m = e.target.closest('[data-m]');
    if (!m || m.disabled) return;
    const k = m.dataset.m;
    if (run?.k === k) { run.stop(); return; } // Dừng sớm: lấy trung bình những lần đã đọc
    const at0 = standAt(p, chosen)[k], name = at0.moved ? `${w} ở hàng ${num(at0.r)}, ${w} ${num(at0.c)}` : pts[k].name.toLocaleLowerCase('vi');
    const r = measure({ onTick: (left, acc) => {
      if (!b.isConnected) return stop();
      const el = b.querySelector('[data-mstate]');
      if (el) el.textContent = `Đang đo ${name}… còn ${Math.max(0, left)} giây${acc ? `, GPS sai khoảng ${Math.round(acc)} m` : ', đang bắt GPS'}`;
    } });
    const me = run = { k, stop: r.stop };
    draw(`Đang đo ${name}…`);
    try {
      const pt = await r.promise;
      if (run !== me || !b.isConnected) return; // đã đóng tấm hay bấm Xoá giữa chừng: không lưu
      run = null;
      const at = standAt(p, chosen)[k];
      await setPoint(p, /** @type {any} */ (k), pt, { r: at.r, c: at.c });
      draw(pt.acc > WEAK ? `Đã lưu ${name}, nhưng GPS sai khoảng ${Math.round(pt.acc)} m. Ra chỗ thoáng, ít tán cây rồi đo lại cho chắc.` : `Đã lưu ${name}.`);
    } catch (err) {
      if (run !== me) return;
      run = null;
      if (b.isConnected) draw(geoError(err));
    }
  };
}

/** Tấm "Tôi đang ở trụ nào?": theo dõi GPS, báo hàng và trụ gần nhất, bấm để mở trụ đó. */
export function openWhere(p, openPost) {
  const w = treeWord(p.crop), G = gridOf(p);
  if (!G) return toast(`Đo vị trí lô trước, đứng ở 3 ${w} góc`);
  const b = sheet(`${p.name}: tôi đang ở ${w} nào?`, `
    <p class="big-num" data-where aria-live="polite">Đang bắt GPS…</p>
    <p class="small muted" data-whereacc></p>
    <p class="small">Giữ màn hình sáng, đi tới đâu số đổi theo tới đó. GPS điện thoại thường sai vài mét nên có thể lệch 1, 2 ${w}: nhìn ${w} đã đánh dấu gần đó để chắc.</p>
    <div class="sh-foot"><button class="btn pri" data-whereopen disabled>Mở ${w} này để ghi</button></div>`);
  let at = null;
  const stop = follow(pt => {
    if (!b.isConnected) return stop();
    const n = nearest(G, pt);
    at = n;
    b.querySelector('[data-where]').textContent = n.inside ? `Hàng ${num(n.row)}, ${w} ${num(n.col)}` : `Ngoài lô, gần hàng ${num(n.row)}, ${w} ${num(n.col)}`;
    b.querySelector('[data-whereacc]').textContent = `GPS sai khoảng ${num(Math.round(pt.acc))} m${n.off ? `, có thể lệch ${num(n.off)} ${w}` : ''}`;
    b.querySelector('[data-whereopen]').disabled = false;
  }, err => {
    if (!b.isConnected) return stop();
    b.querySelector('[data-where]').textContent = 'Chưa lấy được vị trí';
    b.querySelector('[data-whereacc]').textContent = geoError(err);
  });
  b.closest('dialog')?.addEventListener('close', stop, { once: true });
  b.onclick = e => {
    if (!e.target.closest('[data-whereopen]') || !at) return;
    stop();
    openPost(p, at.row, at.col);
  };
}
