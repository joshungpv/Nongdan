// @ts-check
// Số ký theo lô, theo nông sản: hái về cộng vào lô đã chọn; phơi xong trừ hàng tươi, cộng hàng khô.
// Mẻ phơi chung nhiều lô chia theo số ký tươi mỗi lô đang có (lô hái nhiều thì phơi nhiều), không chia đều.
import { S, plotWeights, treeWord } from './store.js';

const n = (/** @type {any} */ v) => +v || 0;
const fold = (/** @type {any} */ s) => String(s || '').trim().toLocaleLowerCase('vi');
const order = (/** @type {any} */ a, /** @type {any} */ b) => a.date.localeCompare(b.date) || (a.kind === 'phoi' ? 1 : 0) - (b.kind === 'phoi' ? 1 : 0) || (a.updatedAt || 0) - (b.updatedAt || 0);

/**
 * @param {any[]} rows các dòng thu, phơi
 * @returns {Record<string, Record<string, number>>} ký theo lô ('_all' là không chọn lô), theo tên nông sản (không dấu hoa)
 */
export function plotBalances(rows) {
  /** @type {Record<string, Record<string, number>>} */
  const kg = {};
  const add = (/** @type {string} */ id, /** @type {any} */ product, /** @type {number} */ q) => {
    const m = kg[id] || (kg[id] = {}); const k = fold(product) || '?'; m[k] = (m[k] || 0) + q;
  };
  for (const s of [...rows].filter(x => x.kind === 'thu' || x.kind === 'phoi').sort(order)) {
    const ids = s.plotIds && s.plotIds.length ? s.plotIds : ['_all'];
    // Hái chung nhiều lô: chia số ký theo số cây, trụ mỗi lô (như chi phí chung), không chia đều
    if (s.kind === 'thu') { const { w } = plotWeights(ids); ids.forEach((/** @type {string} */ id) => add(id, s.product, n(s.qty) * w[id])); continue; }
    const k = fold(s.from) || '?';
    const have = ids.map((/** @type {string} */ id) => Math.max(0, (kg[id] || {})[k] || 0));
    const sum = have.reduce((a, b) => a + b, 0);
    ids.forEach((/** @type {string} */ id, /** @type {number} */ i) => {
      const part = sum > 0 ? have[i] / sum : 1 / ids.length;
      add(id, s.from, -n(s.fromQty) * part); add(id, s.product, n(s.qty) * part);
    });
  }
  return kg;
}

/** Số ký hàng tươi còn chưa phơi ở các lô đã chọn (bỏ qua một lần phơi đang sửa) */
export function freshInPlots(/** @type {any} */ product, /** @type {string[]} */ ids, skipId = '') {
  const kg = plotBalances(/** @type {any} */ (S).sales.filter((/** @type {any} */ x) => x.id !== skipId));
  const k = fold(product);
  return ids.reduce((a, id) => a + Math.max(0, (kg[id] || {})[k] || 0), 0);
}

/**
 * Chi phí làm ra hàng khô của một loại cây, chỉ tính phần đã phơi: mỗi lô lấy chi phí nhân phần hàng tươi của lô đã đem phơi
 * (hái 800 kg tươi, phơi 500 kg thì lấy 5/8). Chi phí Cả vườn (spread) chia cho các lô như plotWeights (theo số cây, có lô chưa ghi thì chia đều).
 * Lô không hái tươi mà có hàng khô (hái khô luôn) thì lấy hết. Có lần hái không chọn lô thì không chia theo lô được: lấy cả cây nhân phần đã phơi chung.
 * @param {{ rows: any[], kg: Record<string, Record<string, number>>, plots: any[], plotCost: Record<string, number>, spread: number, total: number, fresh: string[], dry: string }} a
 * @returns {{ cost: number, done: number, part: number }} done: số lô đã phơi (hết hay một phần), part: số lô mới phơi một phần
 */
export function dryCost({ rows, kg, plots, plotCost, spread, total, fresh, dry }) {
  /** @type {Record<string, number>} */
  const got = {};
  for (const s of rows) {
    if (s.kind !== 'thu' || !fresh.includes(fold(s.product))) continue;
    const ids = s.plotIds && s.plotIds.length ? s.plotIds : ['_all'];
    const { w } = plotWeights(ids);
    ids.forEach((/** @type {string} */ id) => { got[id] = (got[id] || 0) + n(s.qty) * w[id]; });
  }
  const left = (/** @type {string} */ id) => fresh.reduce((a, k) => a + Math.max(0, (kg[id] || {})[k] || 0), 0);
  const share = (/** @type {string} */ id) => got[id] > 0 ? Math.min(1, Math.max(0, 1 - left(id) / got[id])) : ((kg[id] || {})[dry] || 0) > 0 ? 1 : 0;
  if (!plots.length || got._all > 0 || ((kg._all || {})[dry] || 0) > 0) {
    const all = Object.values(got).reduce((a, b) => a + b, 0);
    const s = all > 0 ? Math.min(1, Math.max(0, 1 - Object.keys(got).reduce((a, id) => a + left(id), 0) / all)) : 1;
    return { cost: total * s, done: s > 0 ? plots.length : 0, part: s > 0 && s < 1 ? plots.length : 0 };
  }
  const { w } = plotWeights(plots.map(p => p.id));
  let cost = 0, done = 0, part = 0;
  for (const p of plots) {
    const s = share(p.id);
    cost += ((plotCost[p.id] || 0) + spread * w[p.id]) * s;
    if (s > 0) done++;
    if (s > 0 && s < 0.999) part++;
  }
  return { cost, done, part };
}

/** Chữ đơn vị khi chia chi phí theo số cây: vườn một loại cây thì "trụ" (tiêu) hay "cây"; trồng xen thì "cây, trụ" */
export function splitWord(/** @type {string[]} */ ids) {
  const crops = new Set(ids.map(id => /** @type {any} */ (S).plots.find((/** @type {any} */ p) => p.id === id)?.crop || 'khac'));
  if (crops.size > 1 && crops.has('tieu')) return 'cây, trụ';
  return treeWord([...crops][0]);
}
