// Vị trí lô trên Sơ đồ trụ: đo 3 trụ góc bằng GPS, rồi "Tôi đang ở trụ nào?" khi đi trong vườn.
// Lưu và đo ở js/plotGeo.js, toán ở js/geoGrid.js. Vị trí chỉ nằm trên máy này.
import { treeWord } from '../store.js';
import { esc, num } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { counts } from '../posts.js';
import { POINTS, SECONDS, geoOf, gridOf, geoStale, setPoint, clearGeo, measure, follow, geoError } from '../plotGeo.js';
import { gridWarnings, nearest, plantedArea, fmtM, fmtArea } from '../geoGrid.js';

const up = s => s[0].toUpperCase() + s.slice(1);
/** GPS báo sai số lớn hơn chừng này (mét) thì nhắc đo lại trụ đó. */
const WEAK = 15;

/** Ba trụ cần đứng đo của lô p: tên gọi và hàng, trụ. */
function points(p) {
  const w = treeWord(p.crop), r = +p.rows, c = +p.cols;
  return {
    a: { name: `${up(w)} đầu hàng 1`, at: `Hàng 1, ${w} 1` },
    b: { name: `${up(w)} cuối hàng 1`, at: `Hàng 1, ${w} ${num(c)}` },
    c: { name: `${up(w)} đầu hàng cuối`, at: `Hàng ${num(r)}, ${w} 1` },
  };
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

/** Gắn vào onclick của Sơ đồ trụ. Trả về true khi đã xử lý cú bấm. openPost mở một trụ để ghi. */
export function geoClick(e, p, openPost) {
  if (e.target.closest('[data-geo-measure]')) { openMeasure(p); return true; }
  if (e.target.closest('[data-geo-where]')) { openWhere(p, openPost); return true; }
  return false;
}

/** Tấm đo 3 trụ. */
export function openMeasure(p) {
  const w = treeWord(p.crop), pts = points(p);
  const b = sheet(`${p.name}: đo vị trí lô`, '');
  let run = null; // lần đo đang chạy: { k, stop }
  const stop = () => { const r = run; run = null; r?.stop(); };
  b.closest('dialog')?.addEventListener('close', stop, { once: true });

  const draw = (state = '') => {
    const g = geoOf(p.id) || {}, G = gridOf(p), stale = geoStale(p);
    b.innerHTML = `
      <p class="small">Đứng sát gốc từng ${w} dưới đây, bấm Đo và giữ máy yên khoảng ${SECONDS} giây. Để màn hình sáng. Lần đầu máy hỏi cho lấy vị trí thì chọn Cho phép.${p.rowStart ? ` Hàng 1 ở ${esc(p.rowStart)}.` : ''}</p>
      <ul class="list">${POINTS.map((k, i) => {
        const x = stale ? null : g[k], busy = run?.k === k;
        const info = x ? `Đã đo, GPS sai khoảng ${num(Math.round(x.acc))} m${x.acc > WEAK ? ': hơi yếu, nên ra chỗ thoáng đo lại' : ''}` : 'Chưa đo';
        return `<li><div class="main"><b>${i + 1}. ${esc(pts[k].name)}</b><span class="small muted">${esc(pts[k].at)} · ${esc(info)}</span></div>
          <button class="btn sm${x ? ' ghost' : ' pri'}" data-m="${k}"${run && !busy ? ' disabled' : ''}>${busy ? 'Dừng' : x ? 'Đo lại' : 'Đo'}</button></li>`;
      }).join('')}</ul>
      <p class="small" data-mstate aria-live="polite">${esc(state)}</p>
      ${G && !stale ? `<p class="small">Đo xong: ${w} cách nhau ${fmtM(G.postGap)}, hàng cách nhau ${fmtM(G.rowGap)}.</p>${gridWarnings(G).map(t => `<p class="small warn-text">${esc(t)}</p>`).join('')}` : ''}
      <p class="small muted">Đây là vị trí chính xác của vườn nên chỉ lưu trên máy này: không nằm trong file sao lưu, không gửi lên Google Sheets hay tài khoản. Đổi máy thì đo lại.</p>
      <div class="sh-foot">${geoOf(p.id) ? '<button class="btn danger" data-geo-clear>Xoá vị trí lô</button>' : ''}<button class="btn pri" data-mdone>Xong</button></div>`;
  };
  draw();

  b.onclick = async e => {
    if (e.target.closest('[data-mdone]')) { stop(); closeSheet(); return; }
    if (e.target.closest('[data-geo-clear]')) {
      stop();
      if (await ask(`Xoá vị trí đã đo của ${p.name}? Sơ đồ và các ${w} đã ghi vẫn giữ nguyên.`, 'Xoá vị trí')) { await clearGeo(p.id); toast('Đã xoá vị trí lô'); }
      return draw();
    }
    const m = e.target.closest('[data-m]');
    if (!m || m.disabled) return;
    const k = m.dataset.m;
    if (run?.k === k) { run.stop(); return; } // Dừng sớm: lấy trung bình những lần đã đọc
    const name = pts[k].name.toLocaleLowerCase('vi');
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
      await setPoint(p, k, pt);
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
