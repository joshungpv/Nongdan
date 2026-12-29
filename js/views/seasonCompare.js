// @ts-check
// So sánh các vụ trên một thẻ: số ký làm ra, ký mỗi trụ (cây), chi phí, giá thành mỗi ký, giá bán trung bình, lời lỗ.
// Dùng thử 29/12/2026, sổ 5 vụ: muốn biết năm nào lời hơn phải đổi danh sách vụ 5 lần và tự nhớ số.
import { sorted, treeWord, mainCrop } from '../store.js';
import { esc, num, money, moneyShort } from '../util.js';
import { isFresh } from '../sales.js';
import { seasonResult } from '../youngPlots.js';
import { oversold } from '../seasonStock.js';

const MAX = 8; // sổ nhiều năm: chỉ so 8 vụ gần nhất cho máy yếu khỏi chậm

/** Một dòng so sánh cho một vụ */
export function seasonRow(/** @type {any} */ season) {
  const r = seasonResult(season);
  // Hàng đem bán: hàng khô nếu có, không thì thứ làm ra nhiều nhất
  const made = (/** @type {any} */ p) => p.harvested + p.made;
  const p = r.products.filter((/** @type {any} */ x) => !isFresh(x.product) && made(x) > 0).sort((a, b) => made(b) - made(a))[0]
    || r.products.filter((/** @type {any} */ x) => made(x) > 0).sort((a, b) => made(b) - made(a))[0] || null;
  const kg = p ? made(p) : 0;
  const trees = r.plots.filter((/** @type {any} */ x) => x.plot && x.kg > 0).reduce((/** @type {number} */ a, /** @type {any} */ x) => a + (x.trees || 0), 0);
  const unsold = p ? (r.unsold.find((/** @type {any} */ u) => u.product === p.product)?.qty || 0) : 0;
  return { season, product: p?.product || '', kg, perTree: trees && kg ? kg / trees : 0, cost: r.cost, costPerKg: r.costPerKg, avgPrice: p?.avgPrice || 0,
    revenue: r.revenue, profit: r.profit, unsold, over: oversold(season).length > 0 };
}

/** Thẻ So sánh các vụ (từ hai vụ trở lên). Bấm một dòng để xem vụ đó. */
export function compareCard(current = '') {
  const list = sorted('seasons', 'from').reverse().slice(0, MAX);
  if (list.length < 2) return '';
  const w = treeWord(mainCrop());
  const rows = list.map(seasonRow);
  const line = (/** @type {any} */ x) => [
    x.kg ? `${num(Math.round(x.kg))} kg ${esc(x.product)}` : 'Chưa ghi thu hoạch',
    x.perTree ? `${num(Math.round(x.perTree * 100) / 100)} kg/${w}` : '',
    x.costPerKg ? `giá thành ${money(Math.round(x.costPerKg))}/kg` : '',
    x.avgPrice ? `bán TB ${money(Math.round(x.avgPrice))}/kg` : '',
    `chi ${moneyShort(x.cost)}`
  ].filter(Boolean).join(' · ');
  const flags = (/** @type {any} */ x) => [x.unsold >= 1 ? `còn ${num(Math.round(x.unsold))} kg chưa bán` : '', x.over ? '<span class="bad">bán nhiều hơn làm ra</span>' : ''].filter(Boolean).join(' · ');
  return `<article class="card"><h3>So sánh các vụ</h3><ul class="list">${rows.map(x => `<li class="tap" data-season="${esc(x.season.id)}"${x.season.id === current ? ' aria-current="true"' : ''}><div class="main"><b>${esc(x.season.name)}</b><span class="small muted">${line(x)}</span>${flags(x) ? `<span class="small">${flags(x)}</span>` : ''}</div>
    <span class="end ${x.revenue ? (x.profit >= 0 ? 'good' : 'bad') : 'muted'}"><b>${x.revenue ? `${x.profit >= 0 ? 'Lời' : 'Lỗ'} ${moneyShort(Math.abs(x.profit))}` : 'Chưa bán'}</b></span></li>`).join('')}</ul>
    <p class="small muted">Lời lỗ là tiền đã bán trừ chi phí của vụ; vụ còn hàng chưa bán thì lời sẽ tăng khi bán. Bấm một vụ để xem chi tiết.</p></article>`;
}
