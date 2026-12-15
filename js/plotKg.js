// @ts-check
// Số ký theo lô, theo nông sản: hái về cộng vào lô đã chọn; phơi xong trừ hàng tươi, cộng hàng khô.
// Mẻ phơi chung nhiều lô chia theo số ký tươi mỗi lô đang có (lô hái nhiều thì phơi nhiều), không chia đều.
import { S } from './store.js';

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
    if (s.kind === 'thu') { ids.forEach((/** @type {string} */ id) => add(id, s.product, n(s.qty) / ids.length)); continue; }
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
