// @ts-check
// Nhập dữ liệu từ bảng tính (Excel, CSV, Google Sheets, chữ dán): cách ghép đã lưu,
// xem trước, nhập một lần và huỷ được cả lần nhập. Phần đọc ô và ghép cột nằm ở importRead.js.
import { S, byId, save, remove, quietly, saveShift, deleteShift, savePurchase, deletePurchase, itemAvg, itemQty, setSettings, taskName } from './store.js';
import { uid, today } from './util.js';
import { syncPicked } from './sales.js';
import { markDups, payExists, pruneNew } from './importExtra.js';
import { findPlot, previewPlots, commitPlots, undoFilled } from './importPlots.js';
import { fold, KINDS, parseDate, parseTask, num, money, txt, isTotalRow, splitPlots } from './importRead.js';
export { paySheet, readPays, newPays, payText } from './importExtra.js';
export { fold, KINDS, parseDate, parseNum, parseTask, guessHeader, guessMap, guessKind, kindScore, viewOnly, isPostSheet, splitPlots, templateSheets } from './importRead.js';

// ---------- Cách ghép đã lưu ----------
const sig = headers => headers.map(fold).filter(Boolean);
export const savedMaps = () => S.settings.importMaps || [];
export function findSavedMap(headers) {
  const hs = sig(headers);
  return savedMaps().find(m => Object.values(m.cols).every(c => hs.includes(c)) && m.headers.every(c => hs.includes(c))) || null;
}
export function applySaved(m, headers) {
  const hs = headers.map(fold), map = {};
  for (const [k, c] of Object.entries(m.cols)) { const i = hs.indexOf(c); if (i >= 0) map[k] = i; }
  return map;
}
export async function saveMap(name, kind, headers, map, opts) {
  const cols = Object.fromEntries(Object.entries(map).filter(([, i]) => i !== '' && i != null && i >= 0).map(([k, i]) => [k, fold(headers[i])]));
  const m = { id: uid(), name: name || KINDS[kind].name, kind, headers: sig(headers), cols, opts, at: today() };
  const rest = savedMaps().filter(x => !(x.kind === kind && JSON.stringify(x.headers) === JSON.stringify(m.headers)));
  await setSettings({ importMaps: [m, ...rest].slice(0, 20) });
  return m;
}
export async function deleteSavedMap(id) { await setSettings({ importMaps: savedMaps().filter(m => m.id !== id) }); }

// ---------- Tìm theo tên (không dấu) ----------
const findBy = (store, name) => { const f = fold(name); return f ? S[store].find(x => fold(x.name) === f) : null; };
function guessItemKind(name, kindText, taskType) {
  const k = fold(kindText), n = fold(name);
  if (/thuoc|bvtv/.test(k)) return 'thuoc';
  if (/phan/.test(k)) return 'phan';
  if (/vat tu|dung cu|khac/.test(k)) return 'vattu';
  if (/thuoc|tru sau|tru benh|tru nam|tru co|diet|regent|confidor|anvil/.test(n)) return 'thuoc';
  if (/phan|npk|ure|kali|lan|dap|vi sinh|huu co|voi|canxi/.test(n)) return 'phan';
  if (taskType === 'phun') return 'thuoc';
  if (taskType === 'bon') return 'phan';
  return 'vattu';
}

// ---------- Xem trước: biến các dòng thành bản ghi, chưa lưu gì ----------
// opts: { useStock: trừ kho cho vật tư dùng, laborPaid: tiền công đã trả, paidAll: hàng mua đã trả đủ khi không có cột Đã trả,
//         skipDup: bỏ qua mục giống hệt dữ liệu đã có, plotMap: { tên lô trong file (không dấu): id lô đang có },
//         crop: cây trồng cho lô mới tạo }
export function preview(rows, headerRow, kind, map, opts = {}) {
  if (kind === 'plots') return previewPlots(rows, headerRow, map, opts);
  const get = (r, k) => (k in map && map[k] !== '' && map[k] != null && map[k] >= 0) ? r[map[k]] ?? '' : '';
  const out = { kind, groups: [], skipped: [], rows: 0, newItems: new Map(), newPlots: new Map(), filePlots: new Map(), newWorkers: new Map(), newDealers: new Map(), total: 0 };
  const groups = new Map();
  const year = +today().slice(0, 4);
  const notePlot = name => { if (!findPlot(name)) out.newPlots.set(fold(name), name); };
  for (let i = headerRow + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const line = i + 1;
    const mapped = Object.keys(map).map(k => txt(get(r, k)));
    if (!mapped.some(Boolean)) { if (r.some(c => txt(c))) out.skipped.push({ line, why: 'Các cột đã chọn đều trống' }); continue; }
    const date = parseDate(get(r, 'date'), year);
    if (!date && isTotalRow(r)) { out.skipped.push({ line, why: 'Dòng tổng cộng' }); continue; }
    if (!date) { out.skipped.push({ line, why: get(r, 'date') === '' ? 'Thiếu ngày' : `Ngày "${txt(get(r, 'date'))}" chưa đọc được` }); continue; }
    if (date > '2100' || date < '1990') { out.skipped.push({ line, why: 'Ngày không hợp lý' }); continue; }
    // Tên lô trong file chưa có trong app: người dùng có thể ghép vào lô đang có (opts.plotMap)
    // Hai lô trong file ghép vào cùng một lô thì chỉ ghi lô đó một lần
    const plots = [...new Map(splitPlots(get(r, 'plots')).map(nm => {
      if (!findPlot(nm)) out.filePlots.set(fold(nm), nm);
      const p = opts.plotMap?.[fold(nm)] && byId('plots', opts.plotMap[fold(nm)]);
      const name = p ? p.name : nm;
      return [fold(name), name];
    })).values()];
    if (kind === 'shift') {
      const typeText = txt(get(r, 'type'));
      const type = parseTask(typeText) || (txt(get(r, 'item')) ? 'bon' : 'khac');
      const key = [date, type, plots.map(fold).sort().join('|')].join('#');
      let g = groups.get(key);
      if (!g) { g = { date, type, typeText, plots, mats: [], labor: [], other: 0, notes: [], weather: '', lines: [] }; groups.set(key, g); out.groups.push(g); }
      g.lines.push(line);
      plots.forEach(notePlot);
      const item = txt(get(r, 'item')), qty = num(get(r, 'qty')), m = money(get(r, 'money'));
      if (item) {
        if (!qty && !m) { out.skipped.push({ line, why: `"${item}" không có số lượng, đã bỏ phần vật tư` }); }
        else {
          if (!findBy('items', item)) out.newItems.set(fold(item), { name: item, unit: txt(get(r, 'unit')), kind: guessItemKind(item, '', type) });
          g.mats.push({ name: item, qty: qty || 0, money: m, unit: txt(get(r, 'unit')) });
        }
      }
      const worker = txt(get(r, 'worker'));
      let cong = num(get(r, 'cong')), rate = money(get(r, 'rate'));
      const labor = money(get(r, 'labor'));
      if (labor && !rate) { if (!cong) cong = 1; rate = Math.round(labor / cong); }
      if (cong && rate) {
        const wname = worker || 'Công thuê';
        if (!findBy('workers', wname)) out.newWorkers.set(fold(wname), wname);
        // Trả theo ký hái: cột "Trả theo" ghi ký/kg, hay ghi chú "trả theo ký" (file xuất bản 15/12 đầu tiên)
        const by = /\b(ky|kg|ki)\b/.test(fold(get(r, 'by'))) || /tra theo (ky|kg)/.test(fold(get(r, 'note'))) ? 'kg' : 'cong';
        g.labor.push({ name: wname, cong, rate, by });
      }
      g.other += money(get(r, 'other'));
      if (!g.weather) g.weather = txt(get(r, 'weather'));
      const note = txt(get(r, 'note'));
      if (note) g.notes.push(note);
      if (type === 'khac' && typeText && !g.notes.includes(typeText)) g.notes.unshift(typeText);
      g.total = g.mats.reduce((a, x) => a + (x.money || 0), 0) + g.labor.reduce((a, x) => a + x.cong * x.rate, 0) + g.other;
    } else if (kind === 'buy') {
      const item = txt(get(r, 'item'));
      if (!item) { out.skipped.push({ line, why: 'Thiếu tên mặt hàng' }); continue; }
      const qty = num(get(r, 'qty'));
      if (!(qty > 0)) { out.skipped.push({ line, why: `"${item}" thiếu số lượng` }); continue; }
      let m = money(get(r, 'money'));
      const price = money(get(r, 'price'));
      if (!m && price) m = Math.round(price * qty);
      const dealer = txt(get(r, 'dealer'));
      const key = date + '#' + fold(dealer);
      let g = groups.get(key);
      if (!g) { g = { date, dealer, lines: [], items: [], paid: null, paidGiven: 0, given: false, blank: 0, notes: [] }; groups.set(key, g); out.groups.push(g); }
      g.lines.push(line);
      if (!findBy('items', item)) out.newItems.set(fold(item), { name: item, unit: txt(get(r, 'unit')), kind: guessItemKind(item, get(r, 'kind'), '') });
      if (dealer && !findBy('dealers', dealer)) out.newDealers.set(fold(dealer), dealer);
      g.items.push({ name: item, qty, money: m });
      const paidCell = get(r, 'paid');
      // Đọc theo từng dòng: dòng ghi Đã trả lấy số đó, dòng để trống theo dấu "Dòng không ghi Đã trả là đã trả đủ"
      if (txt(paidCell) !== '') { g.given = true; g.paidGiven += money(paidCell); } else g.blank += m;
      const note = txt(get(r, 'note')); if (note) g.notes.push(note);
      g.total = g.items.reduce((a, x) => a + x.money, 0);
    } else {
      const m = money(get(r, 'money'));
      if (!m) { out.skipped.push({ line, why: 'Thiếu số tiền' }); continue; }
      plots.forEach(notePlot);
      const g = { date, plots, what: txt(get(r, 'what')), note: txt(get(r, 'note')), money: m, total: m, lines: [line] };
      out.groups.push(g);
    }
    out.rows++;
  }
  if (kind === 'buy') for (const g of out.groups) {
    g.paid = g.given ? Math.min(g.paidGiven + (opts.paidAll === false ? 0 : g.blank), g.total) : null;
    g.owe = !g.dealer ? 0 : Math.max(0, g.total - (g.paid != null ? g.paid : opts.paidAll === false ? 0 : g.total));
  }
  // Mục trùng với dữ liệu đã có sẽ bị bỏ qua: không tính vào "sẽ tạo mới" và cảnh báo kho
  out.dups = markDups(kind, out.groups);
  const kept = opts.skipDup === false ? out.groups : out.groups.filter(g => !g.dup);
  if (kept.length < out.groups.length) pruneNew(kind, out, kept);
  // Vật tư dùng nhiều hơn số đang có trong kho: báo trước để không nhập xong mới thấy kho âm
  out.negStock = [];
  if (kind === 'shift' && opts.useStock !== false) {
    const use = new Map();
    for (const g of kept) for (const x of g.mats) if (x.qty > 0) { const k = fold(x.name); const u = use.get(k) || { name: x.name, unit: x.unit, qty: 0 }; u.qty += x.qty; use.set(k, u); }
    for (const [k, u] of use) {
      const it = findBy('items', u.name), have = it ? itemQty(it.id) : 0;
      if (u.qty > have + 1e-9) out.negStock.push({ name: it ? it.name : u.name, unit: (it && it.unit) || u.unit || '', have, use: u.qty, isNew: !it, key: k });
    }
  }
  out.total = out.groups.reduce((a, g) => a + (g.total || 0), 0);
  out.opts = opts;
  return out;
}

export const groupTitle = (kind, g) => kind === 'shift' ? (g.type === 'khac' && g.typeText ? g.typeText : taskName(g.type))
  : kind === 'buy' ? `Nhập ${g.items.length} món${g.dealer ? ' · ' + g.dealer : ''}` : (g.what || 'Chi phí khác');

// ---------- Nhập thật ----------
// Lô mới lấy cây trồng nhiều nhất trong vườn
function mainCrop() {
  const n = {};
  for (const p of S.plots) n[p.crop] = (n[p.crop] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'khac';
}
// Dấu nội dung của một trang, để biết trang đó đã nhập rồi
export function rowsSig(rows) {
  let h = 2166136261;
  const s = JSON.stringify(rows);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36) + '-' + s.length.toString(36);
}
// meta.pays: các lần trả đọc từ trang Trả tiền (trả công khi nhập ca làm, trả nợ đại lý khi nhập hàng); có thì không tính tiền công là đã trả hết
export async function commit(pv, fileName = '', meta = {}) {
  const o = pv.opts || {};
  const groups = o.skipDup === false ? pv.groups : pv.groups.filter(g => !g.dup);
  const imp = { id: uid(), date: today(), at: Date.now(), kind: pv.kind, name: fileName, sheet: meta.sheet || '', sig: meta.sig || '', rows: pv.rows, records: groups.length,
    created: { items: [], plots: [], workers: [], dealers: [] } };
  const make = async (store, name, extra) => {
    const o = await save(store, { id: uid(), name, importId: imp.id, ...extra });
    imp.created[store].push(o.id);
    return o;
  };
  const plotIds = async names => {
    const ids = [];
    for (const n of names) { let p = findPlot(n); if (!p) p = await make('plots', n, { crop: o.crop || mainCrop(), trees: '', area: '', year: '' }); ids.push(p.id); }
    return ids;
  };
  const itemId = async (name, unit, kind) => { let it = findBy('items', name); if (!it) { const info = pv.newItems.get(fold(name)) || {}; it = await make('items', name, { kind: info.kind || kind || 'vattu', unit: info.unit || unit || '', min: '', photoIds: [] }); } return it.id; };
  await quietly(async () => {
    if (pv.kind === 'plots') await commitPlots(groups, imp, make);
    else if (pv.kind === 'buy') {
      for (const g of groups) {
        let dealerId = '';
        if (g.dealer) { let d = findBy('dealers', g.dealer); if (!d) d = await make('dealers', g.dealer, { phone: '', note: '' }); dealerId = d.id; }
        const lines = [];
        for (const x of g.items) lines.push({ itemId: await itemId(x.name), qty: x.qty, price: x.money });
        const total = lines.reduce((a, l) => a + l.price, 0);
        const paidNow = !dealerId ? total : Math.max(0, total - g.owe);
        await savePurchase({ id: uid(), date: g.date, dealerId, paidNow, note: g.notes.join('; '), photoIds: [], importId: imp.id }, lines);
      }
    } else if (pv.kind === 'other') {
      for (const g of groups) {
        await saveShift({ id: uid(), date: g.date, type: 'khac', plotIds: await plotIds(g.plots), weather: '', materials: [], labor: [], other: g.money,
          otherNote: g.what || 'Chi phí khác', note: g.note, photoIds: [], recipeId: '', tanks: '', importId: imp.id });
      }
    } else {
      for (const g of groups) {
        const mats = [];
        for (const x of g.mats) mats.push({ itemId: await itemId(x.name, x.unit), qty: x.qty, money: x.money });
        const labor = [];
        for (const l of g.labor) {
          let w = findBy('workers', l.name);
          if (!w) w = await make('workers', l.name, l.by === 'kg' ? { rate: '', rateKg: l.rate, phone: '' } : { rate: l.rate, phone: '' });
          labor.push({ workerId: w.id, by: l.by, cong: l.cong, rate: l.rate });
        }
        /** @type {any} */
        const sh = { id: uid(), date: g.date, type: g.type, plotIds: await plotIds(g.plots), weather: g.weather, materials: mats.filter(m => m.qty > 0), labor, other: g.other,
          otherNote: g.other ? 'Chi phí khác (nhập từ file)' : '', note: g.notes.join('; '), photoIds: [], recipeId: '', tanks: '', importId: imp.id };
        // Vật tư có tiền nhưng không có số lượng: tính vào chi phí khác để không mất tiền
        for (const m of mats) if (!(m.qty > 0) && m.money) { sh.other += m.money; sh.otherNote = 'Vật tư (nhập từ file)'; }
        if (o.useStock !== false) await saveShift(sh);
        else {
          sh.materials = sh.materials.map(l => ({ itemId: l.itemId, qty: +l.qty, cost: Math.round(+l.qty * itemAvg(l.itemId, sh.date)) }));
          sh.labor = sh.labor.map(l => ({ ...l, amount: Math.round(l.cong * l.rate) }));
          await save('shifts', sh);
        }
        // Giữ đúng số tiền vật tư ghi trong file
        const saved = byId('shifts', sh.id);
        let changed = false;
        saved.materials = saved.materials.map(l => { const src = mats.find(m => m.itemId === l.itemId && m.qty === l.qty && m.money); if (src) { changed = true; return { ...l, cost: src.money }; } return l; });
        if (changed) await save('shifts', saved);
        await syncPicked(saved, { importId: imp.id }); // ca hái trả theo ký: ghi lại số ký hái về
        if (o.laborPaid !== false && !meta.pays) for (const l of saved.labor) await save('payments', { id: uid(), workerId: l.workerId, amount: l.amount, date: g.date, note: 'Nhập từ file', importId: imp.id });
      }
    }
    for (const x of meta.pays || []) {
      const [store, key, kindStore] = pv.kind === 'buy' ? ['dealerPays', 'dealerId', 'dealers'] : ['payments', 'workerId', 'workers'];
      let who = findBy(kindStore, x.to);
      if (who && payExists(store, key, who.id, x)) continue;
      if (!who) who = await make(kindStore, x.to, kindStore === 'dealers' ? { phone: '', note: '' } : { rate: '', phone: '' });
      await save(store, { id: uid(), [key]: who.id, amount: x.amount, date: x.date, note: x.note || 'Nhập từ file', importId: imp.id });
    }
    await save('imports', imp);
  });
  return imp;
}

// ---------- Huỷ cả một lần nhập ----------
export const importsList = () => [...S.imports].sort((a, b) => (b.at || 0) - (a.at || 0));
export function importCounts(imp) {
  return {
    shifts: S.shifts.filter(x => x.importId === imp.id).length,
    purchases: S.purchases.filter(x => x.importId === imp.id).length,
    payments: S.payments.filter(x => x.importId === imp.id).length,
    dealerPays: S.dealerPays.filter(x => x.importId === imp.id).length,
    plots: imp.kind === 'plots' ? S.plots.filter(x => x.importId === imp.id).length + (imp.filled || []).length : 0
  };
}
export async function undoImport(imp) {
  const kept = [];
  await quietly(async () => {
    for (const s of S.shifts.filter(x => x.importId === imp.id)) await deleteShift(s);
    for (const p of S.purchases.filter(x => x.importId === imp.id)) await deletePurchase(p);
    for (const p of S.payments.filter(x => x.importId === imp.id)) await remove('payments', p.id);
    for (const p of S.dealerPays.filter(x => x.importId === imp.id)) await remove('dealerPays', p.id);
    await undoFilled(imp);
    // Mục tạo mới lúc nhập: chỉ xoá khi không còn dùng ở đâu khác
    const usedItem = id => S.moves.some(m => m.itemId === id) || S.recipes.some(r => (r.lines || []).some(l => l.itemId === id)) || S.plans.some(p => (p.materials || []).some(l => l.itemId === id));
    const usedPlot = id => S.shifts.some(s => (s.plotIds || []).includes(id)) || S.plans.some(p => (p.plotIds || []).includes(id)) || S.flowers.some(f => f.plotId === id) || S.notes.some(n => (n.plotIds || []).includes(id));
    const usedWorker = id => S.shifts.some(s => (s.labor || []).some(l => l.workerId === id)) || S.payments.some(p => p.workerId === id);
    const usedDealer = id => S.purchases.some(p => p.dealerId === id) || S.dealerPays.some(p => p.dealerId === id);
    const used = { items: usedItem, plots: usedPlot, workers: usedWorker, dealers: usedDealer };
    for (const [store, ids] of Object.entries(imp.created || {})) for (const id of ids) {
      if (!byId(store, id)) continue;
      if (used[store](id)) kept.push(byId(store, id).name); else await remove(store, id);
    }
    await remove('imports', imp.id);
  });
  return kept;
}
