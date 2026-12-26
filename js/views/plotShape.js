// Sơ đồ theo hình thật: vẽ các trụ đúng chỗ đã đo (phía bắc ở trên), trụ có chuyện tô màu như sơ đồ lưới,
// chỗ trống bỏ trống nên lô méo hiện đúng hình. Cả vườn: các lô đã đo đặt đúng chỗ của nhau.
// Vị trí lấy ở js/plotGeo.js, toán ở js/geoGrid.js.
import { sorted, treeWord } from '../store.js';
import { esc, num, today } from '../util.js';
import { postsOf, isNew } from '../posts.js';
import { geoOf, gridOf, geoStale } from '../plotGeo.js';
import { postXY, toXY, fromXY, nearest, fmtM } from '../geoGrid.js';

/** Lô nhiều hơn chừng này trụ thì chỉ vẽ viền lô và trụ có chuyện, cho máy yếu khỏi chậm. */
export const DOTS_MAX = 8000;
const W = 340; // bề ngang khung vẽ

/** 4 góc lô (mét, so với trụ đầu hàng 1 của lô). */
const corners = G => [postXY(G, 1, 1), postXY(G, 1, G.cols), postXY(G, G.rows, G.cols), postXY(G, G.rows, 1)];

/** Khung vẽ cho các điểm (mét): trả về hàm đổi mét ra điểm vẽ, và chiều cao khung. */
function frame(pts, pad) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  const k = W / Math.max(x1 - x0, 1), H = Math.max(120, Math.min(560, (y1 - y0) * k));
  const s = Math.min(k, H / Math.max(y1 - y0, 1));
  const ox = (W - (x1 - x0) * s) / 2, oy = (H - (y1 - y0) * s) / 2;
  return { H, s, at: p => ({ x: ox + (p.x - x0) * s, y: H - oy - (p.y - y0) * s }), back: q => ({ x: x0 + (q.x - ox) / s, y: y0 + (H - oy - q.y) / s }) };
}
const f1 = v => Math.round(v * 10) / 10;

/** Khung vẽ một lô: chừa quanh lô một khoảng trụ và chỗ cho nhãn "Hàng 1, trụ 1" (khoảng 20 điểm vẽ). */
function lotFrame(G) {
  const gap = Math.min(G.postGap, G.rowGap), cs = corners(G);
  return frame(cs, gap + 20 / frame(cs, gap).s);
}

/** Vẽ một lô theo hình thật. here: chỗ đang đứng (toạ độ GPS) nếu đang theo dõi. */
export function shapeSvg(p, here = null) {
  const G = gridOf(p);
  if (!G || geoStale(p)) return '';
  const w = treeWord(p.crop), t = today();
  const gap = Math.min(G.postGap, G.rowGap), F = lotFrame(G);
  const r = Math.max(1.2, Math.min(6, gap * F.s * 0.32));
  const at = new Map(postsOf(p.id).map(x => [`${x.row}:${x.col}`, x]));
  const many = G.rows * G.cols > DOTS_MAX;
  let dots = '', marks = '';
  for (let row = 1; row <= G.rows; row++) for (let col = 1; col <= G.cols; col++) {
    const x = at.get(`${row}:${col}`);
    if (!x && many) continue;
    if (x?.status === 'trong') continue; // chỗ trống: không vẽ, để thấy hình lô thật
    const q = F.at(postXY(G, row, col));
    if (!x || !x.status && !(x.job && !x.jobDone)) { dots += `M${f1(q.x)} ${f1(q.y)}h0`; continue; }
    const cls = `ps s-${x.status || 'none'}${isNew(x, t) ? ' new' : ''}${x.job && !x.jobDone ? ' job' : ''}`;
    marks += `<circle class="${cls}" cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(r * 1.25)}" data-r="${row}" data-c="${col}"><title>Hàng ${row}, ${w} ${col}</title></circle>`;
  }
  const edge = corners(G).map(c => F.at(c)).map(q => `${f1(q.x)},${f1(q.y)}`).join(' ');
  const first = F.at(postXY(G, 1, 1));
  return `<svg class="pshape" viewBox="0 0 ${W} ${f1(F.H)}" role="img" aria-label="${esc(p.name)} theo hình thật, phía bắc ở trên" data-s="${F.s}">
    <polygon class="ps-edge" points="${edge}"/>
    ${dots ? `<path class="ps-dots" d="${dots}" stroke-width="${f1(r * 2)}"/>` : ''}
    ${marks}
    ${firstLabel(G, F, first, r, w)}
    <text class="ps-n" x="${W - 8}" y="16" text-anchor="end">↑ Bắc</text>
    ${hereMark(G, F, here, r)}
  </svg>`;
}

/**
 * Nhãn "Hàng 1, trụ 1" đặt ra phía ngoài lô, tính từ giữa lô qua trụ đó, và không tràn khỏi khung
 * (dùng thử 26/12/2026: nhãn nằm đè lên các chấm trụ và bị cắt chữ ở mép trái).
 */
function firstLabel(G, F, first, r, w) {
  const cs = corners(G).map(c => F.at(c));
  const cx = cs.reduce((a, c) => a + c.x, 0) / 4, cy = cs.reduce((a, c) => a + c.y, 0) / 4;
  const dx = first.x - cx, dy = first.y - cy, d = Math.hypot(dx, dy) || 1;
  const gap = r + 9;
  const x = Math.max(4, Math.min(W - 4, first.x + dx / d * gap)), y = Math.max(11, Math.min(F.H - 3, first.y + dy / d * gap + 4));
  const anchor = x < 70 ? 'start' : x > W - 70 ? 'end' : 'middle';
  return `<text class="ps-lbl" x="${f1(x)}" y="${f1(y)}" text-anchor="${anchor}">Hàng 1, ${w} 1</text>`;
}

function hereMark(G, F, here, r) {
  if (!here) return '';
  const q = F.at(toXY(G.origin, here)), acc = Math.max(r * 2, (here.acc || 0) * F.s);
  return `<g class="ps-me"><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(acc)}" class="ps-acc"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(Math.max(4, r * 1.4))}" class="ps-dot"/></g>`;
}

/**
 * Chạm vào một chỗ trên hình: trụ gần chỗ chạm nhất (hàng, trụ), hay null khi chạm ra ngoài lô.
 * sx, sy là điểm trong khung vẽ (0..340).
 */
export function pickAt(p, sx, sy) {
  const G = gridOf(p);
  if (!G) return null;
  const F = lotFrame(G);
  const n = nearest(G, fromXY(G.origin, F.back({ x: sx, y: sy })));
  return n.inside ? { row: n.row, col: n.col } : null;
}

/** Các lô đã đo đủ 3 trụ (và chưa đổi số hàng, trụ sau khi đo). */
export const shapedPlots = () => sorted('plots').filter(p => gridOf(p) && !geoStale(p));

/** Cả vườn: viền từng lô đã đo, đúng chỗ của nhau, kèm tên lô. Chạm vào lô để mở sơ đồ lô đó. */
export function gardenSvg(here = null) {
  const list = shapedPlots();
  if (!list.length) return '';
  const o = geoOf(list[0].id).a; // gốc chung: trụ đầu hàng 1 của lô đầu tiên
  const shapes = list.map(p => { const G = gridOf(p), d = toXY(o, G.origin); return { p, pts: corners(G).map(c => ({ x: c.x + d.x, y: c.y + d.y })) }; });
  const F = frame(shapes.flatMap(s => s.pts), 6);
  const body = shapes.map(({ p, pts }) => {
    const q = pts.map(c => F.at(c)), cx = q.reduce((a, c) => a + c.x, 0) / 4, cy = q.reduce((a, c) => a + c.y, 0) / 4;
    return `<g class="ps-plot" data-plot="${esc(p.id)}"><polygon points="${q.map(c => `${f1(c.x)},${f1(c.y)}`).join(' ')}"/><text x="${f1(cx)}" y="${f1(cy + 5)}" text-anchor="middle">${esc(p.name)}</text></g>`;
  }).join('');
  let me = '';
  if (here) { const q = F.at(toXY(o, here)); me = `<g class="ps-me"><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(Math.max(6, (here.acc || 0) * F.s))}" class="ps-acc"/><circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="5" class="ps-dot"/></g>`; }
  return `<svg class="pshape" viewBox="0 0 ${W} ${f1(F.H)}" role="img" aria-label="Các lô đã đo trong vườn, phía bắc ở trên">${body}<text class="ps-n" x="${W - 8}" y="16" text-anchor="end">↑ Bắc</text>${me}</svg>`;
}

/** Một dòng chú thích dưới hình lô. */
export function shapeNote(p) {
  const G = gridOf(p), w = treeWord(p.crop);
  if (!G) return '';
  const big = G.rows * G.cols > DOTS_MAX;
  return `<p class="small muted">Phía bắc ở trên. Mỗi chấm là một ${w}, ${w} cách nhau ${fmtM(G.postGap)}. Chỗ trống không vẽ.${big ? ` Lô hơn ${num(DOTS_MAX)} ${w} nên chỉ vẽ ${w} có ghi chép.` : ''} Chạm vào ${w} để ghi.</p>`;
}
