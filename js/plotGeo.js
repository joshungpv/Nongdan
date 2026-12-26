// @ts-check
// Vị trí 3 trụ của mỗi lô, đo bằng GPS của máy ngay ngoài vườn.
// Đây là vị trí chính xác của vườn, nên chỉ giữ trên máy này: bản ghi 'geo' trong bảng meta, ghi bằng rawPut
// (không vào sổ thay đổi của tài khoản), không nằm trong file sao lưu, Google Sheets hay tài khoản.
// Toán dựng lưới ở js/geoGrid.js.
import * as db from './db.js';
import { S, byId, emit } from './store.js';
import { average, makeGrid } from './geoGrid.js';

/** Ba trụ cần đo, theo thứ tự. */
export const POINTS = /** @type {const} */ (['a', 'b', 'c']);
/** Mỗi trụ đứng đo bao nhiêu giây. */
export const SECONDS = 20;
/** Test đặt số giây ngắn hơn ở đây. */
export const tuning = { seconds: SECONDS };

/** @returns {Record<string, any>} */
const all = () => (/** @type {any} */ (S).geo ||= {});
export const geoOf = (/** @type {string} */ plotId) => all()[plotId] || null;
/** Lưới của lô, hoặc null khi chưa đo đủ 3 trụ. */
export function gridOf(/** @type {any} */ p) { return p ? makeGrid(geoOf(p.id), +p.rows, +p.cols) : null; }
/** Số lô có vị trí đo trên máy này (chỉ đếm lô còn trong sổ). */
export const geoCount = () => Object.keys(all()).filter(id => byId('plots', id)).length;

async function write() {
  const g = all();
  for (const id of Object.keys(g)) if (!byId('plots', id) || !Object.keys(g[id]).some(k => POINTS.includes(/** @type {any} */ (k)))) delete g[id];
  if (Object.keys(g).length) await db.rawPut('meta', { id: 'geo', plots: g });
  else await db.rawDel('meta', 'geo');
  emit();
}

/**
 * Lưu một trụ đã đo (k là 'a', 'b' hay 'c'), kèm hàng r, trụ c của trụ đã đứng (góc lô là chỗ trống thì là trụ khác
 * cùng hàng). Số hàng, số trụ của lô lúc đo cũng ghi lại, để biết khi lô đổi số hàng.
 */
export async function setPoint(/** @type {any} */ p, /** @type {'a'|'b'|'c'} */ k, /** @type {any} */ pt, /** @type {{ r: number, c: number } | null} */ at = null) {
  const g = all();
  const pos = at ? { r: +at.r, c: +at.c } : {};
  g[p.id] = { ...(g[p.id] || {}), [k]: { lat: pt.lat, lon: pt.lon, acc: pt.acc, n: pt.n, at: Date.now(), ...pos }, rows: +p.rows, cols: +p.cols };
  await write();
}
/** Bỏ một trụ đã đo (đổi sang đứng trụ khác thì phải đo lại trụ đó). */
export async function dropPoint(/** @type {string} */ plotId, /** @type {'a'|'b'|'c'} */ k) {
  const g = all()[plotId];
  if (g?.[k]) { delete g[k]; await write(); }
}
/** Xoá vị trí một lô. */
export async function clearGeo(/** @type {string} */ plotId) { delete all()[plotId]; await write(); }
/** Xoá vị trí mọi lô (Xoá toàn bộ dữ liệu). */
export async function clearAllGeo() { /** @type {any} */ (S).geo = {}; await db.rawDel('meta', 'geo'); }

/** Lô đổi số hàng, số trụ sau khi đo: 3 trụ đã đo không còn là trụ góc nữa, cần đo lại. */
export function geoStale(/** @type {any} */ p) {
  const g = geoOf(p.id);
  return !!g && (g.rows !== +p.rows || g.cols !== +p.cols);
}

/**
 * Đứng yên ở một trụ, đọc GPS trong `seconds` giây rồi lấy trung bình.
 * onTick(giây còn lại, sai số hiện tại) để màn hình đếm ngược. stop() trả về để dừng sớm.
 * @param {{ seconds?: number, onTick?: (left: number, acc: number | null) => void }} [o]
 */
export function measure({ seconds = tuning.seconds, onTick = () => {} } = {}) {
  /** @type {{ lat: number, lon: number, acc: number }[]} */
  const samples = [];
  let watch = -1, timer = /** @type {any} */ (0), done = false;
  /** @type {(v: any) => void} */ let ok = () => {};
  /** @type {(e: any) => void} */ let fail = () => {};
  const finish = (/** @type {any} */ err) => {
    if (done) return; done = true;
    clearInterval(timer);
    try { navigator.geolocation.clearWatch(watch); } catch { /* bỏ qua */ }
    const pt = average(samples);
    if (err && !pt) fail(err); else if (pt) ok(pt); else fail({ code: 9 });
  };
  const promise = new Promise((res, rej) => { ok = res; fail = rej; });
  if (!navigator.geolocation) { done = true; fail({ code: 0 }); return { promise, stop: () => {} }; }
  let left = seconds;
  onTick(left, null);
  watch = navigator.geolocation.watchPosition(
    pos => { samples.push({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }); onTick(left, pos.coords.accuracy); },
    err => { if (err.code === 1 || !samples.length && err.code !== 3) finish(err); },
    { enableHighAccuracy: true, maximumAge: 0, timeout: (seconds + 10) * 1000 });
  timer = setInterval(() => { left--; onTick(left, samples.length ? samples[samples.length - 1].acc : null); if (left <= 0) finish(null); }, 1000);
  return { promise, stop: () => finish(null) };
}

/**
 * Theo dõi chỗ đang đứng (màn hình phải sáng). Trả về hàm dừng.
 * @param {(pt: { lat: number, lon: number, acc: number }) => void} cb
 * @param {(e: any) => void} onErr
 */
export function follow(cb, onErr) {
  if (!navigator.geolocation) { setTimeout(() => onErr({ code: 0 })); return () => {}; }
  const id = navigator.geolocation.watchPosition(
    pos => cb({ lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }),
    onErr, { enableHighAccuracy: true, maximumAge: 2000 });
  return () => { try { navigator.geolocation.clearWatch(id); } catch { /* bỏ qua */ } };
}

/** Lời báo khi không lấy được vị trí, theo mã lỗi của trình duyệt. */
export function geoError(/** @type {any} */ e) {
  if (e?.code === 0) return 'Máy hay trình duyệt này không cho lấy vị trí.';
  if (e?.code === 1) return 'Máy chưa cho Nongdan lấy vị trí. Vào Cài đặt của điện thoại, cho trình duyệt (Safari, Chrome) dùng Vị trí, rồi đo lại.';
  return 'Chưa bắt được GPS. Ra chỗ thoáng, bật Vị trí trên điện thoại, giữ màn hình sáng rồi đo lại.';
}
