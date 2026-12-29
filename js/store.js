// Trạng thái app: nạp hết dữ liệu vào bộ nhớ khi mở, ghi xuống IndexedDB khi sửa.
import * as db from './db.js';
import { SCHEMA, upgrade, versionOf } from './migrate.js';
import { uid, today, addDays, diffDays, sum, areaM2 } from './util.js';
import { makeById, makeLaborBook } from './storeFast.js';
import { stamp } from './cloudApi.js';
import { useMoves } from './stockFix.js';
import { lineCosts, stockPrice } from './matCost.js';

export const S = { settings: {} };
export const DATA = db.STORES.filter(s => s !== 'photos' && s !== 'meta');

export const KINDS = { phan: 'Phân bón', thuoc: 'Thuốc BVTV', vattu: 'Vật tư' };
export const CATS = [['phan', 'Phân bón'], ['thuoc', 'Thuốc'], ['vattu', 'Vật tư'], ['cong', 'Nhân công'], ['khac', 'Khác']];
export const TASKS = [
  { id: 'tuoi', name: 'Tưới' },
  { id: 'bon', name: 'Bón phân' },
  { id: 'phun', name: 'Phun thuốc' },
  { id: 'cat', name: 'Cắt cành' },
  { id: 'co', name: 'Làm cỏ' },
  { id: 'thu', name: 'Thu hoạch' },
  { id: 'khac', name: 'Việc khác' }
];
export const taskName = id => (TASKS.find(t => t.id === id) || TASKS[6]).name;
// Số ngày từ ra hoa tới thu hoạch: chỉ là số gợi ý ban đầu, bà con sửa theo giống và vườn mình.
export const CROPS = {
  sau_rieng: { name: 'Sầu riêng', days: 105 },
  ca_phe: { name: 'Cà phê', days: 270 },
  tieu: { name: 'Tiêu', days: 270 },
  khac: { name: 'Cây khác', days: 120 }
};
export const cropName = id => (CROPS[id] || CROPS.khac).name;
export const WEATHER = ['Nắng', 'Có mây', 'Mưa nhẹ', 'Mưa to', 'Gió lớn'];

export const DEFAULTS = {
  gardenName: 'Vườn nhà mình', waterEvery: 7, lat: null, lon: null, place: '',
  sheetUrl: '', sheetKey: '', autoBackup: false, lastBackup: 0, weather: null, guideSeeded: false, sample: false, team: null, teamRejoin: null
};
const subs = new Set();
// Lần sửa dữ liệu gần nhất, để biết còn thay đổi nào chưa đồng bộ lên Google Sheets
const CH = 'nongdan-changedAt';
let changedAt = 0;
try { changedAt = +localStorage.getItem(CH) || 0; } catch (e) { /* không có localStorage */ }
const changeSubs = new Set();
export const onDataChange = f => changeSubs.add(f);
export const lastChange = () => changedAt;
export function markChanged(t = Date.now()) {
  changedAt = t;
  try { localStorage.setItem(CH, String(t)); } catch (e) { /* bỏ qua */ }
  if (t) changeSubs.forEach(f => f());
}
let queued = false;
export const onChange = f => subs.add(f);
let hold = 0;
export function emit() {
  if (hold || queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; subs.forEach(f => f()); });
}

// Ghi nhiều thứ một lượt (vườn mẫu, khôi phục): chỉ vẽ lại màn hình một lần khi xong,
// để không hiện dữ liệu dở dang giữa chừng.
export async function quietly(fn) {
  hold++;
  try { return await fn(); }
  finally { hold--; emit(); }
}

export async function load() {
  for (const s of DATA) S[s] = await db.all(s);
  const m = await db.get('meta', 'settings');
  S.settings = { ...DEFAULTS, ...(m || {}), id: 'settings' };
  S.geo = (await db.get('meta', 'geo'))?.plots || {}; // vị trí trụ của lô, chỉ trên máy này (js/plotGeo.js)
  // Vị trí lưu trước bản 1.0.0 có 4 số lẻ (khoảng 11 m): làm tròn còn khoảng 1 km
  const loc = roundLoc(S.settings);
  if (loc.lat !== S.settings.lat || loc.lon !== S.settings.lon) { Object.assign(S.settings, loc); await db.put('meta', { ...S.settings }); }
  if (versionOf({ version: S.settings.schema }) < SCHEMA) await upgradeOnDevice();
}

// Dữ liệu trên máy còn ở bản cũ: nâng lên bản hiện tại, chỉ ghi lại những bản ghi có đổi
async function upgradeOnDevice() {
  const up = upgrade({ version: S.settings.schema, stores: S }, DATA);
  for (const s of DATA) {
    const changed = up.stores[s].filter((r, i) => JSON.stringify(r) !== JSON.stringify(S[s][i]));
    if (changed.length) await db.putMany(s, changed);
    S[s] = up.stores[s];
  }
  S.settings.schema = SCHEMA;
  await db.put('meta', { ...S.settings });
}

export async function save(store, o) {
  if (!o.id) o.id = uid();
  o.updatedAt = Date.now(); stamp(store, o);
  await db.put(store, o);
  const a = S[store];
  const i = a.findIndex(x => x.id === o.id);
  if (i < 0) a.push(o); else a[i] = o;
  markChanged();
  emit();
  askPersist();
  return o;
}
export async function remove(store, id) {
  await db.del(store, id);
  S[store] = S[store].filter(x => x.id !== id);
  markChanged();
  emit();
}
// Vị trí vườn chỉ để lấy thời tiết: giữ 2 số lẻ (khoảng 1 km), không lộ đúng chỗ nhà, vườn
const round2 = v => v == null || v === '' || !isFinite(+v) ? null : Math.round(+v * 100) / 100;
export const roundLoc = o => ({ lat: round2(o.lat), lon: round2(o.lon) });

export async function setSettings(p) {
  Object.assign(S.settings, p);
  if ('lat' in p || 'lon' in p) Object.assign(S.settings, roundLoc(S.settings));
  await db.put('meta', { ...S.settings });
  emit();
}
export const byId = makeById(S);
// Xếp theo chữ, số trong tên xếp theo giá trị: Lô 2 trước Lô 10
export const sorted = (s, f = 'name') => [...S[s]].sort((a, b) => String(a[f] || '').localeCompare(String(b[f] || ''), 'vi', { numeric: true }));

let asked = false;
function askPersist() {
  if (asked) return; asked = true;
  try { navigator.storage?.persist?.(); } catch (e) { /* bỏ qua */ }
}

// ---------- Kho ----------
export function itemQty(id) { let q = 0; for (const m of S.moves) if (m.itemId === id) q += +m.qty || 0; return Math.round(q * 1000) / 1000; }
// Giá bình quân hàng còn trong kho (js/matCost.js); date: giá tại ngày đó (lúc làm ca)
export const itemAvg = (id, date = '') => stockPrice(S.moves, id, date) || (+byId('items', id)?.price || 0);
// Sắp hết: dưới mức người dùng đặt. Chưa đặt mức thì báo khi đã hết hẳn (từng có hàng, giờ còn 0)
export const isLow = it => { const q = itemQty(it.id); return +it.min > 0 ? q <= +it.min : q <= 0 && S.moves.some(m => m.itemId === it.id && +m.qty > 0); };
export const lowItems = () => S.items.filter(isLow);

/** Cây chính của vườn: cây có nhiều lô nhất, bằng nhau thì nhiều cây, trụ hơn. Chưa có lô thì ''. */
export function mainCrop() {
  const c = {};
  for (const p of S.plots) { const k = p.crop || 'khac'; c[k] = c[k] || [0, 0]; c[k][0]++; c[k][1] += +p.trees || 0; }
  return Object.entries(c).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1])[0]?.[0] || '';
}
/** Lô tiêu đếm theo trụ, cây khác đếm theo cây */
export const treeWord = crop => crop === 'tieu' ? 'trụ' : 'cây';
// Chia một khoản chi cho nhiều lô: theo số cây (trụ) khi lô nào cũng ghi số cây, có lô chưa ghi thì chia đều.
// Vườn nhiều loại cây (cây bơ to hơn cây cà phê nhiều) mà lô nào cũng ghi diện tích thì chia theo diện tích (dùng thử 23/12).
// Ca làm chọn nhiều lô và chi phí Cả vườn (khi tính giá thành) đều chia theo cách này.
export function plotWeights(ids) {
  const ps = ids.map(id => byId('plots', id));
  const trees = ps.map(p => +p?.trees || 0), area = ps.map(p => areaM2(p?.area));
  const byArea = ids.length > 1 && new Set(ps.filter(Boolean).map(p => p.crop || 'khac')).size > 1 && area.every(x => x > 0);
  const byTrees = !byArea && ids.length > 1 && trees.every(x => x > 0);
  const val = byArea ? area : trees, all = val.reduce((a, b) => a + b, 0);
  return { byTrees, byArea, missing: byArea ? [] : ids.filter((id, i) => !trees[i] && byId('plots', id)), w: Object.fromEntries(ids.map((id, i) => [id, byArea || byTrees ? val[i] / all : 1 / ids.length])) };
}

// ---------- Ca làm ----------
export const matTotal = sh => sum(sh.materials || [], l => l.cost);
export const laborTotal = sh => sum(sh.labor || [], l => l.amount);
export const shiftTotal = sh => matTotal(sh) + laborTotal(sh) + (+sh.other || 0);

export async function saveShift(sh) {
  const old = (byId('shifts', sh.id)?.materials || []).map(l => ({ ...l })); // ca cũ giữ giá lúc ghi (js/matCost.js)
  for (const m of S.moves.filter(m => m.shiftId === sh.id)) await remove('moves', m.id);
  sh.materials = lineCosts(old, (sh.materials || []).filter(l => l.itemId && +l.qty > 0), id => itemAvg(id, sh.date));
  sh.labor = (sh.labor || []).filter(l => l.workerId && +l.cong > 0)
    .map(l => ({ workerId: l.workerId, by: l.by === 'kg' ? 'kg' : 'cong', cong: +l.cong, rate: +l.rate || 0, amount: Math.round(+l.cong * (+l.rate || 0)) }));
  sh.other = +sh.other || 0;
  for (const m of useMoves(sh)) await save('moves', m); // mã cố định theo ca và mặt hàng: hai máy sửa cùng ca không trừ kho hai lần
  return save('shifts', sh);
}
export async function deleteShift(sh) {
  for (const m of S.moves.filter(m => m.shiftId === sh.id)) await remove('moves', m.id);
  for (const p of sh.photoIds || []) await db.del('photos', p);
  for (const x of (S.sales || []).filter(x => x.shiftId === sh.id)) await remove('sales', x.id);
  await remove('shifts', sh.id);
}

// ---------- Nhân công ----------
export function earned(wid) { let a = 0; for (const s of S.shifts) for (const l of s.labor || []) if (l.workerId === wid) a += +l.amount || 0; return a; }
export const paid = wid => sum(S.payments.filter(p => p.workerId === wid), p => p.amount);
export const owed = wid => earned(wid) - paid(wid);
export const laborBook = makeLaborBook(S);
export const owedTotal = () => { const b = laborBook(); return sum(S.workers, w => Math.max(0, b.owed(w.id))); };

// ---------- Đại lý: mua chịu, trả dần ----------
// Một lần nhập hàng (purchases) gồm nhiều dòng nhập kho (moves kind 'buy' có purchaseId).
// paidNow: số tiền trả ngay lúc mua. Trả thêm về sau ghi ở dealerPays.
// Dòng nhập kho cũ không có purchaseId coi như đã trả đủ lúc mua.
export const purchaseLines = id => S.moves.filter(m => m.purchaseId === id);
export const purchaseTotal = p => sum(purchaseLines(p.id), m => m.price);
export const purchasePaidNow = p => Math.min(+p.paidNow || 0, purchaseTotal(p));
export const dealerBought = did => sum(S.purchases.filter(p => p.dealerId === did), purchaseTotal);
export const dealerPaid = did => sum(S.purchases.filter(p => p.dealerId === did), purchasePaidNow) + sum(S.dealerPays.filter(p => p.dealerId === did), p => p.amount);
export const dealerOwed = did => dealerBought(did) - dealerPaid(did);
export const dealerOwedTotal = () => sum(S.dealers, d => Math.max(0, dealerOwed(d.id)));

export async function savePurchase(p, lines) {
  for (const m of purchaseLines(p.id)) await remove('moves', m.id);
  for (const l of lines) {
    await save('moves', { id: uid(), itemId: l.itemId, date: p.date, qty: +l.qty, price: +l.price || 0, kind: 'buy', purchaseId: p.id, note: p.note || '' });
  }
  return save('purchases', p);
}
export async function deletePurchase(p) {
  for (const m of purchaseLines(p.id)) await remove('moves', m.id);
  await remove('purchases', p.id);
}

// ---------- Chi phí ----------
// basis 'use': tính theo lúc dùng (vật tư dùng trong ca, công làm). 'cash': tính theo tiền đã chi (nhập hàng, trả công).
export function costs(from, to, basis = 'use') {
  const r = { phan: 0, thuoc: 0, vattu: 0, cong: 0, khac: 0, total: 0, plots: {}, items: {}, shifts: 0 };
  const kindOf = id => byId('items', id)?.kind || 'vattu';
  const addItem = (id, v) => { r.items[id] = (r.items[id] || 0) + v; };
  if (basis === 'use') {
    for (const s of S.shifts) {
      if (s.date < from || s.date > to) continue;
      r.shifts++;
      for (const l of s.materials || []) { r[kindOf(l.itemId)] += +l.cost || 0; addItem(l.itemId, +l.cost || 0); }
      r.cong += laborTotal(s);
      r.khac += +s.other || 0;
      const tot = shiftTotal(s);
      const ps = s.plotIds?.length ? s.plotIds : ['_all'];
      const { w } = plotWeights(ps);
      for (const p of ps) r.plots[p] = (r.plots[p] || 0) + tot * w[p];
    }
  } else {
    // Tiền mua hàng tính lúc trả: trả ngay khi mua, hoặc trả nợ đại lý về sau.
    // Số tiền trả được chia cho các món theo tỉ lệ giá của chúng.
    const spread = (lines, amt) => {
      const tot = sum(lines, m => m.price);
      if (!tot || !amt) return;
      for (const m of lines) { const v = amt * (+m.price || 0) / tot; r[kindOf(m.itemId)] += v; addItem(m.itemId, v); }
    };
    for (const m of S.moves) {
      if (m.kind !== 'buy' || m.purchaseId || m.date < from || m.date > to) continue;
      r[kindOf(m.itemId)] += +m.price || 0; addItem(m.itemId, +m.price || 0);
    }
    for (const p of S.purchases) {
      if (p.date < from || p.date > to) continue;
      spread(purchaseLines(p.id), p.dealerId ? purchasePaidNow(p) : purchaseTotal(p));
    }
    for (const pay of S.dealerPays) {
      if (pay.date < from || pay.date > to) continue;
      spread(S.moves.filter(m => m.purchaseId && byId('purchases', m.purchaseId)?.dealerId === pay.dealerId), +pay.amount || 0);
    }
    for (const p of S.payments) if (p.date >= from && p.date <= to) r.cong += +p.amount || 0;
    for (const s of S.shifts) if (s.date >= from && s.date <= to) r.khac += +s.other || 0;
  }
  r.total = r.phan + r.thuoc + r.vattu + r.cong + r.khac;
  return r;
}
export function currentSeason() {
  const t = today();
  return S.seasons.find(s => s.from <= t && t <= s.to) || [...S.seasons].sort((a, b) => b.from.localeCompare(a.from))[0];
}

// ---------- Lịch ----------
export function upcoming(days = 7) {
  const t = today(), end = addDays(t, days);
  return S.reminders.filter(r => !r.done && r.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}
export async function doneReminder(r) {
  if (+r.every > 0) {
    let d = r.date; const t = today();
    do d = addDays(d, +r.every); while (d <= t);
    await save('reminders', { ...r, date: d });
  } else await save('reminders', { ...r, done: true, doneAt: today() });
}
export function wateringInfo() {
  const last = S.shifts.filter(s => s.type === 'tuoi').map(s => s.date).sort().pop();
  const every = +S.settings.waterEvery || 0;
  if (!last || !every) return { last, next: null, left: null };
  const next = addDays(last, every);
  return { last, next, left: diffDays(today(), next) };
}
export const activeFlowers = () => S.flowers.filter(f => !f.done).sort((a, b) => a.date.localeCompare(b.date));
export const fruitAge = f => diffDays(f.date, today());
export const harvestDate = f => addDays(f.date, +f.days || 0);

// ---------- Kế hoạch ----------
// Việc dự kiến: {id, date, type, title, plotIds, materials:[{itemId, qty}], labor, other, note, shiftId, tpl}
// Đã làm khi ca làm ghi từ việc này (shiftId) còn đó, hoặc bà con đánh dấu done.
export const planDone = p => !!(p.done || (p.shiftId && byId('shifts', p.shiftId)));
export const planShift = p => p.shiftId ? byId('shifts', p.shiftId) : null;
export const planTitle = p => p.title || taskName(p.type);
export const planMatCost = p => sum(p.materials || [], l => (+l.qty || 0) * itemAvg(l.itemId));
export const planCost = p => planMatCost(p) + (+p.labor || 0) + (+p.other || 0);
export const plansIn = (from, to) => S.plans.filter(p => p.date >= from && p.date <= to).sort((a, b) => a.date.localeCompare(b.date));
// Việc dự kiến chưa làm, tới hạn trong số ngày tới (kể cả việc trễ hạn)
export function plansDue(days = 7) {
  const end = addDays(today(), days);
  return S.plans.filter(p => !planDone(p) && p.date <= end).sort((a, b) => a.date.localeCompare(b.date));
}
