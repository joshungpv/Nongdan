// @ts-check
// Phần thêm khi nhập từ file: trang "Trả tiền" của file Nongdan xuất (để giữ đúng nợ công, nợ đại lý)
// và dò mục trùng với dữ liệu đang có trong vườn (để nhập lại một file không nhân đôi số liệu).
import { S, shiftTotal, purchaseTotal, byId } from './store.js';
import { fold, guessHeader, parseDate, money, txt } from './importRead.js';
import { money as vnd, esc } from './util.js';

/** Trang "Trả tiền" trong file (do Nongdan xuất), hoặc null */
export function paySheet(sheets) {
  return (sheets || []).find(sh => {
    const h = (sh.rows[guessHeader(sh.rows)] || []).map(fold);
    return h.includes('khoan tra') && h.includes('tra cho') && h.includes('so tien');
  }) || null;
}

/** Đọc trang Trả tiền: { labor: trả công, dealer: trả nợ đại lý }, mỗi dòng { date, to, amount, note } */
export function readPays(sheet) {
  const out = { labor: [], dealer: [] };
  if (!sheet) return out;
  const rs = sheet.rows, hi = guessHeader(rs), h = (rs[hi] || []).map(fold);
  const col = k => h.indexOf(k);
  const c = { date: col('ngay'), what: col('khoan tra'), to: col('tra cho'), amount: col('so tien'), note: col('ghi chu') };
  for (const r of rs.slice(hi + 1)) {
    const date = parseDate(r[c.date]), amount = money(r[c.amount]), to = txt(r[c.to]), what = fold(r[c.what]);
    if (!date || !(amount > 0) || !to) continue;
    const x = { date, to, amount, note: c.note >= 0 ? txt(r[c.note]) : '' };
    if (/dai ly/.test(what)) out.dealer.push(x);
    else if (/cong/.test(what)) out.labor.push(x);
  }
  return out;
}

const same = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 1;
const nameIs = (store, id, name) => fold(byId(store, id)?.name || '') === fold(name);
// Tên gần giống: "Chị Hoa" và "Chị Hoa hái thuê" là một người
const near = (a, b) => { const x = fold(a), y = fold(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
// Cùng người làm, cùng số công, cùng giá: so từng dòng công của mục trong file với ca đã có
function sameLabor(g, s) {
  const have = (s.labor || []).map(l => ({ name: byId('workers', l.workerId)?.name || '', cong: +l.cong || 0, rate: +l.rate || 0, used: false }));
  if (have.length !== (g.labor || []).length) return false;
  return g.labor.every(l => { const h = have.find(x => !x.used && near(x.name, l.name) && same(x.cong, l.cong) && same(x.rate, l.rate)); if (h) h.used = true; return !!h; });
}
// Cùng lô (khi cả hai có ghi lô)
const samePlots = (names, ids) => !names?.length || !ids?.length
  || (names.length === ids.length && names.every(nm => ids.some(id => near(byId('plots', id)?.name, nm))));

/** Đánh dấu g.dup cho mục giống hệt dữ liệu đã có (cùng ngày, việc, số tiền, người làm, lô); trả về số mục trùng */
export function markDups(kind, groups) {
  let n = 0;
  for (const g of groups) {
    g.dup = kind === 'buy'
      ? S.purchases.some(p => p.date === g.date && same(purchaseTotal(p), g.total) && (g.dealer ? nameIs('dealers', p.dealerId, g.dealer) : !p.dealerId))
      : S.shifts.some(s => s.date === g.date && s.type === (kind === 'other' ? 'khac' : g.type) && same(shiftTotal(s), g.total)
        && (kind === 'other' || sameLabor(g, s)) && samePlots(g.plots, s.plotIds));
    if (g.dup) n++;
  }
  return n;
}

/** Lần trả đã có trong vườn (cùng người, cùng ngày, cùng số tiền) */
export const payExists = (store, key, id, x) => S[store].some(p => p[key] === id && p.date === x.date && same(p.amount, x.amount));

/** Các lần trả trong file sẽ được ghi thêm (bỏ lần đã có trong vườn) */
export function newPays(kind, list) {
  const [store, key, who] = kind === 'buy' ? ['dealerPays', 'dealerId', 'dealers'] : ['payments', 'workerId', 'workers'];
  return (list || []).filter(x => { const w = S[who].find(o => fold(o.name) === fold(x.to)); return !w || !payExists(store, key, w.id, x); });
}

/** Câu về trang Trả tiền ở phần xem trước: chỉ đếm lần trả chưa có trong vườn */
export function payText(kind, list) {
  const add = newPays(kind, list), what = kind === 'buy' ? 'trả nợ đại lý' : 'trả công', sum = add.reduce((a, x) => a + x.amount, 0);
  if (add.length) return `File có trang Trả tiền: app ghi lại ${add.length} lần ${what} (${vnd(sum)}) từ trang đó${kind === 'buy' ? '' : ', nên tiền công còn nợ giữ đúng như sổ cũ'}.`;
  return (list || []).length ? `Các lần ${what} trong trang Trả tiền đã có trong vườn, app không ghi thêm.` : kind === 'buy' ? '' : 'Trang Trả tiền không có lần trả công nào, nên tiền công tính là chưa trả.';
}

/** Bỏ khỏi danh sách "sẽ tạo mới" các tên chỉ có ở mục trùng (sẽ bị bỏ qua) */
export function pruneNew(kind, out, keep) {
  const used = { items: new Set(), plots: new Set(), workers: new Set(), dealers: new Set() };
  for (const g of keep) {
    (g.plots || []).forEach(p => used.plots.add(fold(p)));
    (g.items || g.mats || []).forEach(x => used.items.add(fold(x.name)));
    (g.labor || []).forEach(l => used.workers.add(fold(l.name)));
    if (g.dealer) used.dealers.add(fold(g.dealer));
  }
  for (const [m, u] of [[out.newItems, used.items], [out.newPlots, used.plots], [out.newWorkers, used.workers], [out.newDealers, used.dealers]])
    for (const k of [...m.keys()]) if (!u.has(k)) m.delete(k);
}

/**
 * Ghép tên lô trong file vào lô đang có, thay vì tạo lô mới
 * @param {any} pv @param {Record<string, string>} [plotMap]
 */
export function plotMapHtml(pv, plotMap = {}) {
  /** @type {any[]} */
  const all = /** @type {any} */ (S).plots || [];
  if (!pv.filePlots.size || !all.length) return '';
  const plots = [...all].sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi', { numeric: true }));
  const left = [...pv.filePlots.keys()].filter(k => !plotMap[k]).length;
  const head = left ? `<b>${left} lô trong file chưa có trong app.</b> Chọn lô đang có để ghép vào, hoặc để app tạo lô mới.` : '<b>Lô trong file đã ghép hết vào lô đang có.</b> Muốn tạo lô mới thì đổi ở dưới.';
  return `<p class="small" style="margin-top:10px">${head}</p><div class="map-grid">${[...pv.filePlots].map((/** @type {[string, string]} */ [k, nm]) =>
    `<label><span>Lô "${esc(nm)}" trong file</span><select data-plotmap="${esc(k)}"><option value="">Tạo lô mới "${esc(nm)}"</option>${plots.map(p => `<option value="${esc(p.id)}"${plotMap[k] === p.id ? ' selected' : ''}>Ghép vào ${esc(p.name)}</option>`).join('')}</select></label>`).join('')}</div>`;
}
