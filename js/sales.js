// @ts-check
// Thu hoạch và bán: sản lượng từng lô, lần bán, người mua còn nợ, lời lỗ mỗi vụ.
// Bốn loại dòng trong bảng "sales":
//   thu      { date, seasonId, plotIds, product, qty, note }              sản lượng hái về
//   ban      { date, seasonId, product, qty, price, buyer, received, note } một lần bán
//   thu_tien { date, buyer, amount, note }                                người mua trả thêm tiền còn thiếu
//   phoi     { date, seasonId, plotIds, from, fromQty, product, qty, note } phơi, sấy: fromQty kg tươi ra qty kg khô
import { S, byId, costs, cropName, save, remove, plotWeights } from './store.js';
import { uid } from './util.js';
import { plotBalances, dryCost } from './plotKg.js';

/** @typedef {{ id: string, kind: 'thu'|'ban'|'thu_tien'|'phoi', date: string, seasonId?: string, plotIds?: string[], product?: string, qty?: number, price?: number, buyer?: string, received?: number, amount?: number, from?: string, fromQty?: number, note?: string }} Sale */

/** Tên nông sản gợi ý theo cây trồng */
export const PRODUCTS = {
  tieu: ['Tiêu tươi', 'Tiêu khô'],
  ca_phe: ['Cà phê tươi', 'Cà phê nhân'],
  sau_rieng: ['Sầu riêng'],
  khac: []
};

const n = (/** @type {any} */ v) => +v || 0;
const fold = (/** @type {any} */ s) => String(s || '').trim().toLocaleLowerCase('vi');
/** @returns {Sale[]} */
const all = () => /** @type {any} */ (S).sales || [];

/** Nông sản khi hái về, theo cây của lô */
export const HARVEST_DEFAULT = { tieu: 'Tiêu tươi', ca_phe: 'Cà phê tươi', sau_rieng: 'Sầu riêng' };
/** Phơi, sấy xong ra thứ gì, theo cây */
export const DRY_OF = { tieu: 'Tiêu khô', ca_phe: 'Cà phê nhân' };
/** Nông sản còn tươi, phải phơi hay sấy rồi mới thành hàng khô */
export const isFresh = (/** @type {any} */ p) => /tươi/.test(fold(p));
const CROP_WORDS = [['tieu', /tiêu/], ['ca_phe', /cà phê|cafe|cà-phê|caphe/], ['sau_rieng', /sầu riêng/]];

/** Cây trồng của một nông sản: theo tên, không rõ thì theo lô đã hái ra nó. Trả '' nếu không biết. */
export function cropOf(/** @type {any} */ product) {
  const k = fold(product);
  if (!k) return '';
  for (const [crop, re] of CROP_WORDS) if (/** @type {RegExp} */ (re).test(k)) return /** @type {string} */ (crop);
  const crops = new Set();
  for (const s of all()) {
    if (s.kind !== 'thu' || fold(s.product) !== k) continue;
    for (const id of s.plotIds || []) { const p = byId('plots', id); if (p) crops.add(p.crop || 'khac'); }
  }
  return crops.size === 1 ? /** @type {string} */ ([...crops][0]) : '';
}

/** Cây của các lô đã chọn (không chọn lô thì là cây của cả vườn) */
export const cropsOf = (/** @type {string[]} */ ids) => new Set((ids.length ? ids.map(id => byId('plots', id)).filter(Boolean) : /** @type {any[]} */ (/** @type {any} */ (S).plots || [])).map(p => p.crop || 'khac'));
/** Nông sản hái về gợi ý cho các lô: lần trước ghi gì cho cây đó, chưa có thì hàng tươi của cây.
 * (harvestProducts thay lastProducts: bản trước gợi ý Tiêu khô, nhiều người đã quen chọn theo.) */
export function harvestProductFor(/** @type {string[]} */ ids) {
  const crops = [...cropsOf(ids)];
  if (crops.length !== 1) return productOptions()[0] || '';
  const s = /** @type {any} */ (S).settings || {};
  // Lô cây khác chưa ghi lần nào thì để trống, không mượn "Cà phê tươi" của lô cà phê bên cạnh
  return (s.harvestProducts || {})[crops[0]] || /** @type {any} */ (HARVEST_DEFAULT)[crops[0]] || (crops[0] === 'khac' ? '' : productOptions()[0] || '');
}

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

/**
 * Mỗi lần bán còn thiếu bao nhiêu, sau khi trừ cả các lần người mua trả thêm.
 * Tiền trả thêm của một người mua trừ vào lần bán cũ nhất của người đó trước.
 * @returns {Record<string, number>}
 */
export function saleOwing() {
  /** @type {Record<string, number>} */
  const left = {};
  /** @type {Record<string, number>} */
  const paid = {};
  for (const s of all()) if (s.kind === 'thu_tien') paid[fold(s.buyer)] = (paid[fold(s.buyer)] || 0) + n(s.amount);
  const sales = all().filter(s => s.kind === 'ban').sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));
  for (const s of sales) {
    const k = fold(s.buyer);
    const owe = saleTotal(s) - saleReceived(s);
    const take = Math.min(owe, paid[k] || 0);
    if (k) paid[k] = (paid[k] || 0) - take;
    left[s.id] = owe - take;
  }
  return left;
}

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

/** Nông sản còn trong nhà (hái về, phơi xong, trừ đã bán và đã đem phơi), theo tên */
export function inStock() {
  /** @type {Record<string, number>} */
  const q = {};
  const name = new Map();
  const add = (/** @type {any} */ product, /** @type {number} */ v) => {
    const k = fold(product);
    if (!k) return;
    if (!name.has(k)) name.set(k, String(product).trim());
    q[k] = (q[k] || 0) + v;
  };
  for (const s of all()) {
    if (s.kind === 'thu') add(s.product, n(s.qty));
    else if (s.kind === 'ban') add(s.product, -n(s.qty));
    else if (s.kind === 'phoi') { add(s.from, -n(s.fromQty)); add(s.product, n(s.qty)); }
  }
  return [...name.entries()].map(([k, product]) => ({ product, qty: Math.round(q[k] * 100) / 100 })).filter(x => x.qty > 0);
}

/** Còn trong nhà bao nhiêu ký một nông sản */
export const stockOf = (/** @type {any} */ product) => inStock().find(x => fold(x.product) === fold(product))?.qty || 0;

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
 * Theo cây: chi phí các lô của cây đó, tiền bán các nông sản của cây đó. Vườn có một loại cây thì
 * chi phí chung (ca làm không chọn lô) tính cho cây đó; vườn nhiều loại cây thì để riêng là "chi chung".
 * Theo lô: chi phí của lô; số ký khô (hái về khô, hay phơi xong) và số ký tươi chưa phơi, không cộng lẫn;
 * tiền bán ước theo số ký nhân giá bán trung bình của vụ.
 * Phơi: trừ số ký tươi, cộng số ký khô, ở lô đã chọn khi ghi phơi; phơi chung nhiều lô thì chia theo số ký tươi mỗi lô (plotKg.js).
 * Người mua còn nợ: trừ cả các lần trả thêm về sau.
 * @param {any} season
 */
export function seasonReport(season) {
  const rows = all().filter(s => (s.kind === 'thu' || s.kind === 'ban' || s.kind === 'phoi') && inSeason(s, season));
  const c = costs(season.from, season.to, 'use');
  const owing = saleOwing();
  /** @type {Record<string, { product: string, harvested: number, made: number, dried: number, sold: number, revenue: number, owed: number }>} */
  const prod = {};
  const P = (/** @type {any} */ name) => { const k = fold(name) || '?'; return prod[k] || (prod[k] = { product: String(name || 'Nông sản').trim(), harvested: 0, made: 0, dried: 0, sold: 0, revenue: 0, owed: 0 }); };
  const plotKg = plotBalances(rows);
  let revenue = 0, owed = 0;
  for (const s of rows) {
    if (s.kind === 'thu') P(s.product).harvested += n(s.qty);
    else if (s.kind === 'phoi') { P(s.from).dried += n(s.fromQty); P(s.product).made += n(s.qty); }
    else {
      const p = P(s.product);
      const left = s.id in owing ? owing[s.id] : saleTotal(s) - saleReceived(s);
      p.sold += n(s.qty); p.revenue += saleTotal(s); p.owed += left;
      revenue += saleTotal(s); owed += left;
    }
  }
  const products = Object.entries(prod).map(([k, p]) => ({ key: k, ...p, fresh: isFresh(p.product), avgPrice: p.sold ? p.revenue / p.sold : 0 }))
    .sort((a, b) => b.harvested + b.made + b.sold - a.harvested - a.made - a.sold);
  const avg = Object.fromEntries(products.map(p => [p.key, p.avgPrice]));
  const nameOf = (/** @type {string} */ k) => prod[k] ? prod[k].product : k;
  const crops = byCrop(c, products, plotKg, rows);
  const plotIds = new Set([...Object.keys(c.plots), ...Object.keys(plotKg), ...Object.keys(crops.split.w)]);
  const plots = [...plotIds].map(id => {
    const kg = plotKg[id] || {};
    let dry = 0, fresh = 0, est = 0;
    /** @type {string[]} */
    const dryNames = [], freshNames = [];
    for (const [k, q0] of Object.entries(kg)) {
      const q = Math.max(0, q0);
      if (!q) continue;
      if (isFresh(nameOf(k))) { fresh += q; freshNames.push(nameOf(k)); } else { dry += q; dryNames.push(nameOf(k)); }
      est += q * (avg[k] || 0);
    }
    const plot = id === '_all' ? null : byId('plots', id);
    // Vườn một loại cây: chi phí Cả vườn chia vào từng lô (như giá thành), dòng Cả vườn chỉ còn phần chưa chia
    const cost = crops.spread ? (plot ? (c.plots[id] || 0) + crops.spread * (crops.split.w[id] || 0) : 0) : c.plots[id] || 0;
    return { id, plot, name: plot ? plot.name : 'Cả vườn', crop: plot ? cropName(plot.crop) : '', trees: plot ? n(plot.trees) : 0,
      kg: dry + fresh, dry, fresh, dryName: dryNames.join(', '), freshName: freshNames.join(', '),
      cost, revenueEst: est, profitEst: est - cost, priced: Object.keys(kg).some(k => kg[k] > 0 && avg[k] > 0) };
  }).sort((a, b) => (a.plot ? 0 : 1) - (b.plot ? 0 : 1) || b.kg - a.kg);
  // Hàng còn trong nhà của vụ: chưa bán, chưa đem phơi, ước theo giá bán trung bình
  const unsold = products.map(p => {
    const qty = Math.max(0, Math.round((p.harvested + p.made - p.sold - p.dried) * 100) / 100);
    return { product: p.product, qty, value: qty * p.avgPrice };
  }).filter(x => x.qty > 0);
  return {
    cost: c.total, costs: c, revenue, received: revenue - owed, owed, profit: revenue - c.total,
    products, main: products[0] || null, crops: crops.list, shared: crops.shared, spread: crops.spread, split: crops.split,
    costPerKg: crops.list.length === 1 ? crops.list[0].costPerKg : 0, plots, unsold,
    entries: all().filter(s => s.kind === 'thu_tien' ? season.from <= s.date && s.date <= season.to : inSeason(s, season))
      .sort((a, b) => b.date.localeCompare(a.date) || (/** @type {any} */ (b).updatedAt || 0) - (/** @type {any} */ (a).updatedAt || 0))
  };
}

/**
 * Chia chi phí và tiền bán theo loại cây.
 * Giá mỗi ký: tính theo hàng khô (thứ đem bán) nếu đã có, chưa có thì theo hàng tươi;
 * theo hàng tươi thì chỉ lấy chi phí các lô đã hái; theo hàng khô thì chỉ lấy phần chi phí ứng với hàng tươi đã phơi,
 * chi phí Cả vườn chia cho các lô theo số cây như plotWeights trong store.js (dryCost trong plotKg.js).
 * partial cho biết mới hái, hay mới phơi, mấy lô trên tổng số lô của cây (part: số lô mới phơi một phần).
 * @param {any} c chi phí từ costs()
 * @param {any[]} products
 * @param {Record<string, Record<string, number>>} plotKg
 */
function byCrop(c, products, plotKg, rows) {
  const allPlots = /** @type {any[]} */ (/** @type {any} */ (S).plots || []);
  const garden = [...new Set(allPlots.map(p => p.crop || 'khac'))];
  /** @type {Record<string, any>} */
  const G = {};
  const get = (/** @type {string} */ crop) => G[crop] || (G[crop] = { crop, name: cropName(crop), cost: 0, revenue: 0, owed: 0, products: [] });
  const cropOfProduct = (/** @type {any} */ p) => cropOf(p) || (garden.length === 1 ? garden[0] : 'khac');
  let shared = 0;
  for (const [id, v] of Object.entries(c.plots)) {
    const plot = id === '_all' ? null : byId('plots', id);
    if (plot) get(plot.crop || 'khac').cost += /** @type {number} */ (v);
    else shared += /** @type {number} */ (v);
  }
  for (const p of products) {
    const g = get(cropOfProduct(p.product));
    g.products.push(p); g.revenue += p.revenue; g.owed += p.owed;
  }
  // Chi phí chung (ca làm không chọn lô) chia cho mọi lô theo số cây, trụ, kể cả lô trồng xen cây khác,
  // để mỗi cây chịu đúng phần của mình (bón phân cả rẫy cà phê xen tiêu thì tiêu cũng chịu một phần)
  const ids = allPlots.map(p => p.id), spread = ids.length ? shared : 0, split = plotWeights(ids);
  if (shared && ids.length) { for (const p of allPlots) get(p.crop || 'khac').cost += shared * split.w[p.id]; shared = 0; }
  const spreadOf = (/** @type {string} */ crop) => allPlots.filter(p => (p.crop || 'khac') === crop).reduce((a, p) => a + spread * split.w[p.id], 0);
  const list = Object.values(G).map(g => {
    const dry = g.products.filter((/** @type {any} */ p) => !p.fresh && p.harvested + p.made > 0);
    const fresh = g.products.filter((/** @type {any} */ p) => p.fresh && p.harvested > 0);
    const unit = dry[0] || fresh[0] || null;
    const kg = unit ? (unit.fresh ? unit.harvested : unit.harvested + unit.made) : 0;
    // Lô đã hái của cây này
    const keysOf = new Set(g.products.map((/** @type {any} */ p) => p.key));
    // Tính theo hàng khô thì chỉ lấy lô đã phơi ra hàng khô; lô mới hái tươi chưa phơi để riêng
    // Hàng bán như lúc hái (bơ, sầu riêng: không có hàng tươi đem phơi ra nó) thì tính như hàng tươi: theo lô đã hái, không nói "đã phơi"
    const dryUnit = unit && !unit.fresh && (unit.made > 0 || g.products.some((/** @type {any} */ p) => p.fresh));
    const picked = Object.keys(plotKg).filter(id => dryUnit ? (plotKg[id][unit.key] || 0) > 0 : Object.keys(plotKg[id]).some(k => keysOf.has(k)));
    const cropPlots = allPlots.filter(p => (p.crop || 'khac') === g.crop).map(p => p.id);
    const done = picked.filter(id => cropPlots.includes(id));
    const whole = picked.includes('_all') || !cropPlots.length || done.length >= cropPlots.length;
    const dc = dryUnit && dryCost({ rows, kg: plotKg, plots: allPlots.filter(p => (p.crop || 'khac') === g.crop), plotCost: c.plots, spread: spreadOf(g.crop), total: g.cost,
      fresh: g.products.filter((/** @type {any} */ p) => p.fresh).map((/** @type {any} */ p) => p.key), dry: unit.key });
    // Mới hái một phần: lấy chi phí riêng của các lô đã hái cộng phần chi phí Cả vườn chia cho lô đó, khớp "chi … tr" ở Theo lô
    const cost = dc ? dc.cost : whole ? g.cost : done.reduce((a, id) => a + (c.plots[id] || 0) + spread * (split.w[id] || 0), 0);
    const partial = dc ? (dc.part || dc.done < cropPlots.length ? { done: dc.done, part: dc.part, of: cropPlots.length, dry: true } : null)
      : whole ? null : { done: done.length, of: cropPlots.length, dry: false };
    return { ...g, profit: g.revenue - g.cost, main: unit || g.products[0] || null, unitKg: kg, perKgCost: cost, partial,
      spread: dc && spread && cropPlots.length ? split : null, costPerKg: kg ? cost / kg : 0 };
  }).sort((a, b) => b.revenue - a.revenue || b.cost - a.cost);
  return { list, shared, spread, split };
}

// Ca hái trả theo ký: số ký cân cho người hái cũng là số ký hái về, nên tự ghi một lần thu hoạch gắn với ca (shiftId).
// Không ghi khi ca mở từ form Thu hoạch (harvestId, đã ghi rồi) hay hôm đó, lô đó đã có lần thu hoạch ghi tay.
// extra: trường thêm cho dòng mới, VD importId để huỷ lần nhập thì xoá theo.
const overlap = (/** @type {string[]} */ a = [], /** @type {string[]} */ b = []) => !a.length || !b.length || a.some(id => b.includes(id));
/** @returns {Promise<any>} lần thu hoạch đã ghi hay sửa, null nếu không ghi */
// Lô đó ngày đó đã có thu hoạch ghi tay thì không tự ghi (tránh trùng), trả { skipped, qty, manual, manualQty (tổng các lần ghi tay), manualCount } để báo người dùng;
// force: người dùng bảo ghi thêm.
export async function syncPicked(/** @type {any} */ sh, /** @type {object} */ extra = {}, force = false) {
  const plotIds = [...(sh.plotIds || [])];
  const linked = all().find((/** @type {any} */ x) => x.kind === 'thu' && x.shiftId === sh.id);
  const kg = sh.type === 'thu' ? (sh.labor || []).filter((/** @type {any} */ l) => l.by === 'kg').reduce((/** @type {number} */ a, /** @type {any} */ l) => a + n(l.cong), 0) : 0;
  if (!kg) { if (linked) await remove('sales', linked.id); return null; }
  if (linked) {
    const rec = { ...linked, date: sh.date, plotIds, qty: kg, seasonId: linked.date === sh.date ? linked.seasonId : seasonOf(sh.date) };
    await save('sales', rec); return rec;
  }
  if (sh.harvestId && byId('sales', sh.harvestId)) return null;
  const hand = all().filter((/** @type {any} */ x) => x.kind === 'thu' && !x.shiftId && x.date === sh.date && overlap(x.plotIds, plotIds));
  const manual = hand[0];
  if (manual && !force) {
    const same = hand.filter((/** @type {any} */ x) => fold(x.product) === fold(manual.product));
    return { skipped: true, qty: kg, manual, manualQty: same.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + n(x.qty), 0), manualCount: same.length };
  }
  const rec = { id: uid(), kind: 'thu', date: sh.date, seasonId: seasonOf(sh.date), plotIds, product: harvestProductFor(plotIds), qty: kg, note: 'Tự ghi từ ca hái trả theo ký', shiftId: sh.id, ...extra };
  await save('sales', rec); return rec;
}
