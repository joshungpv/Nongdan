// @ts-check
// Lô mới trồng, chưa cho trái (kiến thiết cơ bản): tiền trồng, chăm lô đó mấy năm đầu là tiền đầu tư,
// không nên trừ vào lời lỗ của vụ đang hái ở các lô khác. Bà con đánh dấu ở Sửa lô; lô có ghi thu hoạch trong vụ
// thì tự tính lại như lô thường, không phải bỏ dấu. (Dùng thử 29/12/2026: 45 tr trồng lô mới làm vụ 2024–2025 lời ít đi.)
import { seasonReport } from './sales.js';

/**
 * Lời lỗ một vụ như seasonReport, nhưng chi phí lô kiến thiết chưa thu hoạch trong vụ để riêng (young), không trừ vào lời.
 * @param {any} season
 */
export function seasonResult(season) {
  const r = seasonReport(season);
  const ys = r.plots.filter((/** @type {any} */ p) => p.plot?.young && !(p.kg > 0) && p.cost > 0);
  const cost = ys.reduce((/** @type {number} */ a, /** @type {any} */ p) => a + p.cost, 0);
  if (!cost) return { ...r, young: null };
  const crops = r.crops.map((/** @type {any} */ g) => {
    const c = ys.filter((/** @type {any} */ p) => (p.plot.crop || 'khac') === g.crop).reduce((/** @type {number} */ a, /** @type {any} */ p) => a + p.cost, 0);
    return c ? { ...g, cost: g.cost - c, profit: (g.profit ?? g.revenue - g.cost) + c, young: c } : g;
  });
  return { ...r, crops, cost: r.cost - cost, profit: r.profit + cost, young: { cost, names: ys.map((/** @type {any} */ p) => p.name), ids: ys.map((/** @type {any} */ p) => p.id) } };
}
