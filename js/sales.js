// @ts-check
// Thu hoạch và bán: sản lượng từng lô, lần bán, người mua còn nợ, lời lỗ mỗi vụ.
// Ba loại dòng trong bảng "sales":
//   thu      { date, seasonId, plotIds, product, qty, note }              sản lượng hái về
//   ban      { date, seasonId, product, qty, price, buyer, received, note } một lần bán
//   thu_tien { date, buyer, amount, note }                                người mua trả thêm tiền còn thiếu
import { S, byId, costs, cropName } from './store.js';

/** @typedef {{ id: string, kind: 'thu'|'ban'|'thu_tien', date: string, seasonId?: string, plotIds?: string[], product?: string, qty?: number, price?: number, buyer?: string, received?: number, amount?: number, note?: string }} Sale */

/** Tên nông sản gợi ý theo cây trồng */
export const PRODUCTS = {
  tieu: ['Tiêu khô', 'Tiêu tươi'],
  ca_phe: ['Cà phê nhân', 'Cà phê tươi'],
  sau_rieng: ['Sầu riêng'],
  khac: []
};

const n = (/** @type {any} */ v) => +v || 0;
const fold = (/** @type {any} */ s) => String(s || '').trim().toLocaleLowerCase('vi');
/** @returns {Sale[]} */
const all = () => /** @type {any} */ (S).sales || [];

/** Gợi ý tên nông sản: từ cây trồng của các lô, rồi các tên đã ghi */
export function productOptions() {
  const out = [];
  for (const p of /** @type {any[]} */ (/** @type {any} */ (S).plots || [])) for (const x of PRODUCTS[p.crop] || []) out.push(x);
  for (const s of all()) if (s.product) out.push(s.product);
  const seen = new Set();
  return out.filter(x => { const k = fold(x); if (seen.has(k)) return false; seen.add(k); return true; });
}
/** Tên người mua đã ghi */
export function buyerNames() {
  const seen = new Map();
  for (const s of all()) if (s.buyer && !seen.has(fold(s.buyer))) seen.set(fold(s.buyer), s.buyer.trim());
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'vi'));
}

/** Tiền của một lần bán */
export const saleTotal = (/** @type {Sale} */ s) => Math.round(n(s.qty) * n(s.price));
/** Tiền đã nhận ngay lúc bán, không quá tiền bán */
export const saleReceived = (/** @type {Sale} */ s) => Math.min(n(s.received), saleTotal(s));

/** Người mua còn nợ bao nhiêu (âm là trả dư) */
export function buyerOwed(/** @type {string} */ name) {
  const k = fold(name);
  let owe = 0;
  for (const s of all()) {
    if (fold(s.buyer) !== k) continue;
    if (s.kind === 'ban') owe += saleTotal(s) - saleReceived(s);
    else if (s.kind === 'thu_tien') owe -= n(s.amount);
  }
  return owe;
}
/** Người mua còn nợ, nhiều trước */
export const buyersOwing = () => buyerNames().map(name => ({ name, owed: buyerOwed(name) })).filter(b => b.owed > 0).sort((a, b) => b.owed - a.owed);
export const owedByBuyersTotal = () => buyersOwing().reduce((a, b) => a + b.owed, 0);

/** Nông sản còn trong nhà (hái về trừ đã bán), theo tên */
export function inStock() {
  /** @type {Record<string, number>} */
  const q = {};
  const name = new Map();
  for (const s of all()) {
    if (s.kind !== 'thu' && s.kind !== 'ban') continue;
    const k = fold(s.product);
    if (!k) continue;
    if (!name.has(k)) name.set(k, String(s.product).trim());
    q[k] = (q[k] || 0) + (s.kind === 'thu' ? 1 : -1) * n(s.qty);
  }
  return [...name.entries()].map(([k, product]) => ({ product, qty: Math.round(q[k] * 100) / 100 })).filter(x => x.qty > 0);
}

/** Vụ của một ngày: vụ chứa ngày đó, không có thì để trống */
export function seasonOf(/** @type {string} */ date) {
  const s = (/** @type {any[]} */ (/** @type {any} */ (S).seasons || [])).find(x => x.from <= date && date <= x.to);
  return s ? s.id : '';
}
/** Dòng thuộc vụ: theo vụ đã chọn khi ghi, dòng chưa chọn vụ thì theo ngày */
const inSeason = (/** @type {Sale} */ s, /** @type {any} */ season) => s.seasonId ? s.seasonId === season.id : season.from <= s.date && s.date <= season.to;

/**
 * Lời lỗ một vụ.
 * Tiền bán: các lần bán của vụ (kể cả bán sau khi hết vụ, nếu ghi là của vụ đó).
 * Chi phí: như màn Chi phí, cách "Theo lúc dùng", trong khoảng ngày của vụ.
 * Theo lô: chi phí của lô; tiền bán ước theo số ký hái ở lô nhân giá bán trung bình của vụ.
 * @param {any} season
 */
export function seasonReport(season) {
  const rows = all().filter(s => (s.kind === 'thu' || s.kind === 'ban') && inSeason(s, season));
  const c = costs(season.from, season.to, 'use');
  /** @type {Record<string, { product: string, harvested: number, sold: number, revenue: number }>} */
  const prod = {};
  const P = (/** @type {any} */ name) => { const k = fold(name) || '?'; return prod[k] || (prod[k] = { product: String(name || 'Nông sản').trim(), harvested: 0, sold: 0, revenue: 0 }); };
  /** @type {Record<string, Record<string, number>>} ký hái theo lô, theo nông sản */
  const plotKg = {};
  let revenue = 0, received = 0;
  for (const s of rows) {
    const p = P(s.product);
    if (s.kind === 'thu') {
      p.harvested += n(s.qty);
      const ids = s.plotIds && s.plotIds.length ? s.plotIds : ['_all'];
      for (const id of ids) { const m = plotKg[id] || (plotKg[id] = {}); m[fold(s.product) || '?'] = (m[fold(s.product) || '?'] || 0) + n(s.qty) / ids.length; }
    } else {
      p.sold += n(s.qty); p.revenue += saleTotal(s);
      revenue += saleTotal(s); received += saleReceived(s);
    }
  }
  const products = Object.entries(prod).map(([k, p]) => ({ key: k, ...p, avgPrice: p.sold ? p.revenue / p.sold : 0 }))
    .sort((a, b) => b.harvested + b.sold - a.harvested - a.sold);
  const avg = Object.fromEntries(products.map(p => [p.key, p.avgPrice]));
  const main = products[0] || null;
  const mainKg = main ? Math.max(main.harvested, main.sold) : 0;
  const plotIds = new Set([...Object.keys(c.plots), ...Object.keys(plotKg)]);
  const plots = [...plotIds].map(id => {
    const kg = plotKg[id] || {};
    const est = Object.entries(kg).reduce((a, [k, q]) => a + q * (avg[k] || 0), 0);
    const plot = id === '_all' ? null : byId('plots', id);
    const cost = c.plots[id] || 0;
    return { id, plot, name: plot ? plot.name : 'Cả vườn', crop: plot ? cropName(plot.crop) : '', trees: plot ? n(plot.trees) : 0,
      kg: Object.values(kg).reduce((a, q) => a + q, 0), cost, revenueEst: est, profitEst: est - cost, priced: Object.keys(kg).some(k => avg[k] > 0) };
  }).sort((a, b) => (a.plot ? 0 : 1) - (b.plot ? 0 : 1) || b.kg - a.kg);
  // Hàng còn trong nhà của vụ: chưa bán, ước theo giá bán trung bình
  const unsold = products.map(p => ({ product: p.product, qty: Math.max(0, p.harvested - p.sold), value: Math.max(0, p.harvested - p.sold) * p.avgPrice })).filter(x => x.qty > 0);
  return {
    cost: c.total, costs: c, revenue, received, owed: revenue - received, profit: revenue - c.total,
    products, main, costPerKg: mainKg ? c.total / mainKg : 0, plots, unsold,
    entries: all().filter(s => s.kind === 'thu_tien' ? season.from <= s.date && s.date <= season.to : inSeason(s, season))
      .sort((a, b) => b.date.localeCompare(a.date))
  };
}
