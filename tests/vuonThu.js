// Các vườn dùng thử dựng sẵn bằng số liệu, giống các vai đã đóng trong những lượt dùng thử:
// tiêu 3 mảnh, cà phê xen tiêu, sầu riêng 2 lô, cà phê mùa hái 3 lô, vườn có lô chưa ghi số cây.
// Dùng chung cho các bài "số liệu phải khớp". Mỗi vườn có một vụ chứa ngày hôm nay.
import { addDays, today } from '../js/util.js';

/** Xoá sạch sổ trên máy (không đụng cài đặt), để dựng vườn khác trong cùng một file test */
export async function wipe(store) {
  for (const t of store.DATA) for (const o of [...(store.S[t] || [])]) await store.remove(t, o.id);
}

const d = n => addDays(today(), n);
let k = 0;
const id = p => `${p}-${++k}`;

/** Dựng các mặt hàng, người làm, vụ chung cho mọi vườn */
async function base(store) {
  const it = { phan: id('it'), thuoc: id('it'), vattu: id('it') };
  await store.save('items', { id: it.phan, name: 'NPK 16-16-8', kind: 'phan', unit: 'bao', price: 650000 });
  await store.save('items', { id: it.thuoc, name: 'Thuốc trị nấm', kind: 'thuoc', unit: 'chai', price: 180000 });
  await store.save('items', { id: it.vattu, name: 'Dây buộc', kind: 'vattu', unit: 'cuộn', price: 45000 });
  const wk = [id('wk'), id('wk')];
  await store.save('workers', { id: wk[0], name: 'Anh Tám', wage: 300000 });
  await store.save('workers', { id: wk[1], name: 'Chị Hoa', wage: 280000 });
  const season = { id: id('vu'), name: 'Vụ thử', from: d(-200), to: d(165) };
  await store.save('seasons', season);
  return { it, wk, season };
}

/** Ca làm: plots rỗng là Cả vườn */
async function shift(store, b, day, plotIds, { phan = 0, thuoc = 0, vattu = 0, cong = 0, other = 0 } = {}) {
  const materials = [];
  if (phan) materials.push({ itemId: b.it.phan, qty: phan, cost: phan * 650000 });
  if (thuoc) materials.push({ itemId: b.it.thuoc, qty: thuoc, cost: thuoc * 180000 });
  if (vattu) materials.push({ itemId: b.it.vattu, qty: vattu, cost: vattu * 45000 });
  const labor = cong ? [{ workerId: b.wk[0], amount: cong }] : [];
  await store.save('shifts', { id: id('ca'), date: d(day), type: phan ? 'bon' : thuoc ? 'phun' : 'khac', plotIds, materials, labor, other, note: '' });
}
const sale = (store, b, o) => store.save('sales', { id: id('ban'), seasonId: b.season.id, note: '', ...o, date: d(o.day ?? -5) });

/** Tiêu 3 mảnh (lượt 3 mảnh): ca riêng từng mảnh, ca Cả vườn, ca hai mảnh, hái chung hai mảnh */
export async function tieuBaManh(store) {
  const b = await base(store);
  const P = ['Mảnh trên đồi', 'Mảnh suối', 'Mảnh sau nhà'].map(() => id('lo'));
  await store.save('plots', { id: P[0], name: 'Mảnh trên đồi', crop: 'tieu', trees: 400 });
  await store.save('plots', { id: P[1], name: 'Mảnh suối', crop: 'tieu', trees: 250 });
  await store.save('plots', { id: P[2], name: 'Mảnh sau nhà', crop: 'tieu', trees: 150 });
  await shift(store, b, -150, [P[0]], { phan: 6, cong: 600000 });
  await shift(store, b, -140, [P[1]], { thuoc: 3, cong: 300000 });
  await shift(store, b, -120, [], { phan: 10, cong: 900000, other: 250000 });
  await shift(store, b, -100, [P[0], P[2]], { thuoc: 4, vattu: 5 });
  await sale(store, b, { kind: 'thu', day: -60, plotIds: [P[0]], product: 'Tiêu khô', qty: 1100 });
  await sale(store, b, { kind: 'thu', day: -55, plotIds: [P[1], P[2]], product: 'Tiêu khô', qty: 800 });
  await sale(store, b, { kind: 'ban', day: -40, product: 'Tiêu khô', qty: 1500, price: 140000, received: 210000000, buyer: 'Thương lái Năm' });
  return { b, plots: P, crops: ['tieu'] };
}

/** Cà phê xen tiêu (lượt 2): chi phí chung phải chia cho cả lô cà phê lẫn lô tiêu */
export async function caPheXenTieu(store) {
  const b = await base(store);
  const C = id('lo'), T = id('lo');
  await store.save('plots', { id: C, name: 'Lô cà phê', crop: 'ca_phe', trees: 700 });
  await store.save('plots', { id: T, name: 'Lô tiêu xen', crop: 'tieu', trees: 300 });
  await shift(store, b, -150, [], { phan: 12, cong: 1200000 });
  await shift(store, b, -130, [C], { thuoc: 2, cong: 280000 });
  await shift(store, b, -110, [T], { thuoc: 2 });
  await shift(store, b, -90, [C, T], { vattu: 8, cong: 560000 });
  await sale(store, b, { kind: 'thu', day: -50, plotIds: [C], product: 'Cà phê nhân', qty: 2100 });
  await sale(store, b, { kind: 'thu', day: -45, plotIds: [T], product: 'Tiêu khô', qty: 600 });
  await sale(store, b, { kind: 'ban', day: -30, product: 'Cà phê nhân', qty: 2000, price: 110000, received: 220000000, buyer: 'Đại lý Hai' });
  await sale(store, b, { kind: 'ban', day: -20, product: 'Tiêu khô', qty: 600, price: 145000, received: 87000000, buyer: 'Đại lý Hai' });
  return { b, plots: [C, T], crops: ['ca_phe', 'tieu'] };
}

/** Sầu riêng 2 lô (lượt 3) */
export async function sauRieng(store) {
  const b = await base(store);
  const A = id('lo'), B = id('lo');
  await store.save('plots', { id: A, name: 'Lô 1', crop: 'sau_rieng', trees: 120 });
  await store.save('plots', { id: B, name: 'Lô 2', crop: 'sau_rieng', trees: 80 });
  await shift(store, b, -120, [], { thuoc: 6, cong: 900000 });
  await shift(store, b, -100, [A], { phan: 8, cong: 600000 });
  await shift(store, b, -80, [B], { phan: 5 });
  await sale(store, b, { kind: 'thu', day: -30, plotIds: [A, B], product: 'Sầu riêng', qty: 9000 });
  await sale(store, b, { kind: 'ban', day: -29, product: 'Sầu riêng', qty: 9000, price: 65000, received: 585000000, buyer: 'Vựa Bảy' });
  return { b, plots: [A, B], crops: ['sau_rieng'] };
}

/** Cà phê mùa hái 3 lô (lượt 5): hái tươi chung nhiều lô, phơi chung, bán nhân */
export async function caPheMuaHai(store) {
  const b = await base(store);
  const P = [id('lo'), id('lo'), id('lo')];
  await store.save('plots', { id: P[0], name: 'Lô 1', crop: 'ca_phe', trees: 900 });
  await store.save('plots', { id: P[1], name: 'Lô 2', crop: 'ca_phe', trees: 700 });
  await store.save('plots', { id: P[2], name: 'Lô 3', crop: 'ca_phe', trees: 500 });
  await shift(store, b, -160, [], { phan: 20, cong: 2400000 });
  await shift(store, b, -120, [P[0]], { thuoc: 4, cong: 560000 });
  await shift(store, b, -60, [P[1], P[2]], { cong: 1500000, other: 300000 });
  await sale(store, b, { kind: 'thu', day: -40, plotIds: [P[0]], product: 'Cà phê tươi', qty: 4000 });
  await sale(store, b, { kind: 'thu', day: -35, plotIds: [P[1], P[2]], product: 'Cà phê tươi', qty: 4800 });
  await sale(store, b, { kind: 'phoi', day: -25, plotIds: [P[0], P[1], P[2]], from: 'Cà phê tươi', fromQty: 8800, product: 'Cà phê nhân', qty: 1760 });
  await sale(store, b, { kind: 'ban', day: -15, product: 'Cà phê nhân', qty: 1700, price: 112000, received: 190400000, buyer: 'Đại lý Út' });
  return { b, plots: P, crops: ['ca_phe'] };
}

/** Vườn có lô chưa ghi số cây: chi phí chung chia đều, hai màn vẫn phải khớp */
export async function thieuSoCay(store) {
  const b = await base(store);
  const A = id('lo'), B = id('lo');
  await store.save('plots', { id: A, name: 'Lô có số trụ', crop: 'tieu', trees: 300 });
  await store.save('plots', { id: B, name: 'Lô chưa ghi', crop: 'tieu' });
  await shift(store, b, -100, [], { phan: 7, cong: 700000 });
  await shift(store, b, -90, [A, B], { thuoc: 3 });
  await sale(store, b, { kind: 'thu', day: -40, plotIds: [A], product: 'Tiêu khô', qty: 700 });
  await sale(store, b, { kind: 'ban', day: -30, product: 'Tiêu khô', qty: 700, price: 140000, received: 98000000, buyer: 'Thương lái Năm' });
  return { b, plots: [A, B], crops: ['tieu'] };
}

export const VUON = { 'tiêu 3 mảnh': tieuBaManh, 'cà phê xen tiêu': caPheXenTieu, 'sầu riêng 2 lô': sauRieng, 'cà phê mùa hái 3 lô': caPheMuaHai, 'lô chưa ghi số cây': thieuSoCay };
