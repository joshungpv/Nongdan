// @ts-check
// Hàng còn trong nhà theo từng vụ. Bà con hay để dành tiêu, cà phê bán sau khi hết vụ, có khi qua năm sau:
// lần bán phải ghi cho vụ làm ra hàng, không phải vụ của ngày bán, thì lời lỗ từng vụ và so sánh giữa các vụ mới đúng.
// (Dùng thử 29/12/2026, sổ 5 vụ: app chọn vụ theo ngày bán nên tiêu vụ trước tính cho vụ sau.)
import { S } from './store.js';
import { isFresh, seasonOf } from './sales.js';

const n = (/** @type {any} */ v) => +v || 0;
const fold = (/** @type {any} */ s) => String(s || '').trim().toLocaleLowerCase('vi');
/** @returns {any[]} */
const rows = () => /** @type {any} */ (S).sales || [];
/** @returns {any[]} */
const seasons = () => [.../** @type {any} */ (S).seasons || []].sort((a, b) => String(a.from).localeCompare(String(b.from)));
/** Dòng thuộc vụ: theo vụ đã chọn khi ghi, dòng chưa chọn vụ thì theo ngày (như seasonReport) */
const inSeason = (/** @type {any} */ s, /** @type {any} */ season) => s.seasonId ? s.seasonId === season.id : season.from <= s.date && s.date <= season.to;

/** Số ký một nông sản của vụ: làm ra (hái về, phơi xong) và đã bán, đã đem phơi. skipId: dòng đang sửa, không tính. */
export function seasonBalance(/** @type {any} */ product, /** @type {any} */ season, skipId = '') {
  const k = fold(product);
  let made = 0, out = 0;
  for (const s of rows()) {
    if (s.id === skipId || !inSeason(s, season)) continue;
    if (s.kind === 'thu' && fold(s.product) === k) made += n(s.qty);
    else if (s.kind === 'phoi') { if (fold(s.product) === k) made += n(s.qty); if (fold(s.from) === k) out += n(s.fromQty); }
    else if (s.kind === 'ban' && fold(s.product) === k) out += n(s.qty);
  }
  return { made, out, left: Math.round((made - out) * 100) / 100 };
}

/** Vụ còn nông sản này chưa bán, vụ cũ trước */
export function stockBySeason(/** @type {any} */ product, skipId = '') {
  return seasons().map(season => ({ season, qty: seasonBalance(product, season, skipId).left })).filter(x => x.qty >= 1); // bỏ số lẻ dưới 1 kg do làm tròn
}

/** Vụ chọn sẵn cho lần bán mới: vụ cũ nhất còn hàng đó (đã bắt đầu trước ngày bán), không có thì vụ của ngày bán */
export function saleSeasonFor(/** @type {any} */ product, /** @type {string} */ date) {
  const has = stockBySeason(product).find(x => x.season.from <= date);
  return has ? has.season.id : seasonOf(date);
}

/** Vụ mà ngày đó thuộc về, khi lần bán để "(theo ngày)" */
export const seasonOn = (/** @type {string} */ date) => seasons().find(s => s.from <= date && date <= s.to) || null;

/** Bà con có ghi làm ra nông sản này (hái về hay phơi xong) ở đâu đó trong sổ: chỉ ghi bán thì không so được */
const tracked = (/** @type {any} */ product) => rows().some(s => (s.kind === 'thu' || s.kind === 'phoi') && fold(s.product) === fold(product));

/** Hàng khô (thứ đem bán) của vụ bán nhiều hơn số làm ra: thường là có lần bán hàng của vụ khác ghi nhầm vào vụ này */
export function oversold(/** @type {any} */ season) {
  /** @type {Map<string, string>} */
  const names = new Map();
  for (const s of rows()) if (s.kind === 'ban' && inSeason(s, season) && !isFresh(s.product)) names.set(fold(s.product), String(s.product).trim());
  return [...names.values()].map(product => ({ product, ...seasonBalance(product, season) }))
    .filter(x => x.out - x.made >= 1 && tracked(x.product));
}
