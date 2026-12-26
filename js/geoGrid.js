// @ts-check
// Toán cho vị trí lô: đổi toạ độ GPS sang mét quanh một trụ, dựng lưới hàng × trụ từ 3 trụ đã đo,
// tìm trụ gần chỗ đang đứng. Không đụng màn hình, nên test chạy thẳng bằng Node.
//
// Vì bà con trồng thẳng hàng, chỉ cần 3 trụ: a = hàng 1 trụ 1, b = hàng 1 trụ cuối, c = hàng cuối trụ 1.
// Từ đó biết hướng hàng, khoảng cách trụ (a→b chia số trụ) và khoảng cách hàng (a→c chia số hàng).
// Lô méo không sao: chỗ không có trụ đã đánh dấu Chỗ trống trên sơ đồ. Góc lô là chỗ trống (lô vạt góc) thì đứng
// ở trụ có thật khác cùng hàng: mỗi trụ đã đo ghi kèm hàng r, trụ c của nó, lưới tính theo đúng trụ đó.

/** @typedef {{ lat: number, lon: number, acc?: number, n?: number }} Pt */
/** @typedef {{ x: number, y: number }} XY */
/**
 * @typedef {{ origin: Pt, u: XY, v: XY, det: number, rows: number, cols: number,
 *   postGap: number, rowGap: number, angle: number, cell: number }} Grid
 */

const M_LAT = 110574, M_LON = 111320; // số mét mỗi độ vĩ, mỗi độ kinh ở xích đạo

/** Điểm p tính bằng mét so với điểm o (x về phía đông, y về phía bắc). Đúng đủ trong vài km. */
export function toXY(/** @type {Pt} */ o, /** @type {Pt} */ p) {
  const k = Math.cos(o.lat * Math.PI / 180);
  return { x: (p.lon - o.lon) * M_LON * k, y: (p.lat - o.lat) * M_LAT };
}

/** Ngược lại với toXY. */
export function fromXY(/** @type {Pt} */ o, /** @type {XY} */ q) {
  const k = Math.cos(o.lat * Math.PI / 180);
  return { lat: o.lat + q.y / M_LAT, lon: o.lon + q.x / (M_LON * k) };
}

/** Đủ 3 trụ và lô có ít nhất 2 hàng, 2 trụ mỗi hàng thì dựng được lưới. */
export const geoReady = (/** @type {any} */ g, /** @type {number} */ rows, /** @type {number} */ cols) =>
  !!(g?.a && g?.b && g?.c && rows >= 2 && cols >= 2);

/**
 * Lưới của lô từ 3 trụ đã đo. null khi chưa đủ hay 3 trụ nằm trên một đường thẳng.
 * @param {any} g  { a, b, c } mỗi cái là một Pt
 * @returns {Grid | null}
 */
export function makeGrid(g, /** @type {number} */ rows, /** @type {number} */ cols) {
  rows = +rows; cols = +cols;
  if (!geoReady(g, rows, cols)) return null;
  const [ra, ca] = postAt(g.a, 1, 1), [rb, cb] = postAt(g.b, 1, cols), [rc, cc] = postAt(g.c, rows, 1);
  const B = toXY(g.a, g.b), C = toXY(g.a, g.c);
  // B = (cb-ca)·u + (rb-ra)·v, C = (cc-ca)·u + (rc-ra)·v: giải ra u (sang trụ kế bên trong hàng), v (sang hàng kế)
  const d1 = cb - ca, e1 = rb - ra, d2 = cc - ca, e2 = rc - ra, D = d1 * e2 - e1 * d2;
  if (!D) return null;
  const u = { x: (e2 * B.x - e1 * C.x) / D, y: (e2 * B.y - e1 * C.y) / D };
  const v = { x: (d1 * C.x - d2 * B.x) / D, y: (d1 * C.y - d2 * B.y) / D };
  const det = u.x * v.y - u.y * v.x;
  const postGap = Math.hypot(u.x, u.y), rowGap = Math.hypot(v.x, v.y);
  if (!postGap || !rowGap || Math.abs(det) < 0.05) return null;
  // Góc giữa hướng hàng và hướng đi qua các hàng: 90° là vuông góc
  const angle = Math.acos(Math.min(1, Math.abs(u.x * v.x + u.y * v.y) / (postGap * rowGap))) * 180 / Math.PI;
  // Gốc lưới là chỗ của hàng 1 trụ 1, kể cả khi chỗ đó không có trụ
  const origin = ca === 1 && ra === 1 ? g.a : fromXY(g.a, { x: -(ca - 1) * u.x - (ra - 1) * v.x, y: -(ca - 1) * u.y - (ra - 1) * v.y });
  return { origin, u, v, det, rows, cols, postGap, rowGap, angle, cell: Math.abs(det) };
}

/** Hàng, trụ của một trụ đã đo: ghi lúc đo, bản cũ không ghi thì là trụ góc mặc định. */
const postAt = (/** @type {any} */ pt, /** @type {number} */ r, /** @type {number} */ c) => [+pt.r || r, +pt.c || c];

/** Vị trí (mét, so với trụ đầu hàng 1) của một trụ. */
export const postXY = (/** @type {Grid} */ G, /** @type {number} */ row, /** @type {number} */ col) =>
  ({ x: (col - 1) * G.u.x + (row - 1) * G.v.x, y: (col - 1) * G.u.y + (row - 1) * G.v.y });

/** Toạ độ GPS của một trụ. */
export const postLatLon = (/** @type {Grid} */ G, /** @type {number} */ row, /** @type {number} */ col) => fromXY(G.origin, postXY(G, row, col));

const clamp = (/** @type {number} */ x, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, x));

/**
 * Trụ gần chỗ đang đứng.
 * inside: false khi đứng ngoài lô quá nửa khoảng trụ, khoảng hàng (khi đó row, col là trụ sát mép gần nhất).
 * off: GPS sai bao nhiêu trụ, tính theo khoảng cách trụ (0 khi không biết sai số).
 * @param {Grid} G
 * @param {Pt} p
 */
export function nearest(G, p) {
  const P = toXY(G.origin, p);
  const i = (P.x * G.v.y - P.y * G.v.x) / G.det; // số trụ tính từ trụ 1
  const j = (G.u.x * P.y - G.u.y * P.x) / G.det; // số hàng tính từ hàng 1
  const inside = i >= -0.5 && i <= G.cols - 0.5 && j >= -0.5 && j <= G.rows - 0.5;
  const col = clamp(Math.round(i) + 1, 1, G.cols), row = clamp(Math.round(j) + 1, 1, G.rows);
  const at = postXY(G, row, col);
  const dist = Math.hypot(P.x - at.x, P.y - at.y);
  const off = p.acc ? Math.round(p.acc / Math.min(G.postGap, G.rowGap)) : 0;
  return { row, col, inside, dist, off };
}

/**
 * Các điều nên kiểm lại sau khi đo đủ 3 trụ. Mảng rỗng khi trông hợp lý.
 * Khoảng cách trụ, hàng của tiêu, cà phê, sầu riêng thường 2–12 m.
 * @param {Grid} G
 */
export function gridWarnings(G) {
  /** @type {string[]} */
  const w = [];
  const bad = (/** @type {number} */ m) => m < 1.2 || m > 15;
  if (bad(G.postGap)) w.push(`Khoảng cách trụ tính ra ${fmtM(G.postGap)}, không giống ngoài vườn. Có thể đứng nhầm trụ, hay số trụ mỗi hàng chưa đúng.`);
  if (bad(G.rowGap)) w.push(`Khoảng cách hàng tính ra ${fmtM(G.rowGap)}, không giống ngoài vườn. Có thể đứng nhầm trụ, hay số hàng chưa đúng.`);
  if (G.angle < 60) w.push('Hướng hàng và hướng qua các hàng lệch nhau nhiều. Kiểm lại đã đứng đúng trụ đầu hàng cuối chưa.');
  return w;
}

/** Mét, một số lẻ, dấu phẩy kiểu Việt Nam. */
export const fmtM = (/** @type {number} */ m) => `${(Math.round(m * 10) / 10).toLocaleString('vi-VN')} m`;

/** Diện tích trồng ước theo số ô có trụ (trừ chỗ trống), tính bằng m². */
export const plantedArea = (/** @type {Grid} */ G, blanks = 0) => Math.max(0, G.rows * G.cols - blanks) * G.cell;

/** m² ra chữ: dưới 1 ha ghi m², từ 1 ha ghi ha. */
export function fmtArea(/** @type {number} */ m2) {
  if (m2 < 10000) return `${Math.round(m2).toLocaleString('vi-VN')} m²`;
  return `${(Math.round(m2 / 1000) / 10).toLocaleString('vi-VN')} ha`;
}

/**
 * Gộp các lần đọc GPS khi đứng yên ở một trụ: lần nào sai số nhỏ thì nặng ký hơn.
 * acc ghi sai số nhỏ nhất máy báo (GPS sai lệch kéo dài vài phút, nên đứng lâu không làm sai số nhỏ đi nhiều).
 * @param {{ lat: number, lon: number, acc: number }[]} samples
 * @returns {Pt | null}
 */
export function average(samples) {
  const ok = samples.filter(s => isFinite(s.lat) && isFinite(s.lon) && s.acc > 0);
  if (!ok.length) return null;
  let sw = 0, la = 0, lo = 0;
  for (const s of ok) { const w = 1 / Math.max(s.acc, 1) ** 2; sw += w; la += s.lat * w; lo += s.lon * w; }
  const acc = Math.min(...ok.map(s => s.acc));
  return { lat: la / sw, lon: lo / sw, acc: Math.round(acc * 10) / 10, n: ok.length };
}
