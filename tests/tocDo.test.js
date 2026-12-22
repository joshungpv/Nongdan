// Tốc độ với sổ lớn (lượt nhiều vườn, 21/12/2026): mỗi vườn 5 lô tiêu, mỗi lô 10 trụ có chuyện, mỗi vườn 30 ca làm một năm,
// mua phân thuốc mỗi tháng, hái và bán. Đo thời gian vẽ các màn nặng, mở và lưu một ca, tính chi phí, xuất Excel.
// Hai điều được soát:
//  1. Sổ 100 vườn (500 lô): mỗi việc xong dưới mức cho phép (đặt rộng vì máy CI chậm hơn điện thoại tầm trung ít nhiều).
//  2. Sổ lớn gấp 5 lần không được chậm hơn gấp ~10 lần: bắt chỗ tính lặp lồng nhau (chậm theo bình phương) trước khi
//     bà con gặp, không phụ thuộc máy nhanh hay chậm.
// In bảng thời gian đo được để so giữa các bản.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $ } = env;
after(() => env.close());
const db = await import('../js/db.js');
const { openShift } = await import('../js/views/shiftForm.js');
const { exportSheets } = await import('../js/exporter.js');
const { seasonReport } = await import('../js/sales.js');
const { addDays, today } = await import('../js/util.js');
const wipe = async () => { for (const t of store.DATA) for (const o of [...(S[t] || [])]) await store.remove(t, o.id); };

/** Dựng sổ n vườn thẳng vào kho dữ liệu rồi mở lại, như bà con mở file sao lưu */
async function dung(n) {
  const t0 = today(), d = k => addDays(t0, -k);
  const rows = { plots: [], shifts: [], items: [], moves: [], purchases: [], dealers: [], workers: [], posts: [], sales: [], seasons: [] };
  rows.seasons.push({ id: 'vu', name: 'Vụ thử', from: d(360), to: addDays(t0, 5) });
  rows.items.push({ id: 'npk', name: 'NPK 16-16-8', kind: 'phan', unit: 'bao', price: 650000 }, { id: 'thuoc', name: 'Thuốc trị nấm', kind: 'thuoc', unit: 'chai', price: 180000 });
  rows.dealers.push({ id: 'dl', name: 'Đại lý Ba' });
  for (let k = 0; k < 6; k++) rows.workers.push({ id: 'wk' + k, name: 'Người làm ' + k, rate: 300000 });
  for (let v = 1; v <= n; v++) {
    const lots = [];
    for (let l = 1; l <= 5; l++) {
      const id = `v${v}l${l}`; lots.push(id);
      rows.plots.push({ id, name: `Vườn ${v} - Lô ${l}`, crop: 'tieu', trees: 400, rows: 16, cols: 25 });
      for (let p = 0; p < 10; p++) rows.posts.push({ id: `${id}-${p}`, plotId: id, row: 1 + p, col: 3 + p, status: p % 3 ? 'benh' : 'chet', note: 'Vàng lá', date: d(p * 7), photoIds: [], job: p % 2 ? 'Thay trụ' : '', workerId: '', jobDone: false, log: [] });
    }
    for (let c = 0; c < 30; c++) {
      const day = d(c * 12), q = 1 + (c % 4);
      rows.shifts.push({ id: `v${v}c${c}`, date: day, type: c % 2 ? 'bon' : 'phun', plotIds: lots, materials: [{ itemId: c % 2 ? 'npk' : 'thuoc', qty: q, cost: q * (c % 2 ? 650000 : 180000) }], labor: [{ workerId: 'wk' + (c % 6), amount: 300000 }], other: 0, note: '' });
      rows.moves.push({ id: `v${v}u${c}`, kind: 'use', shiftId: `v${v}c${c}`, date: day, itemId: c % 2 ? 'npk' : 'thuoc', qty: -q });
    }
    for (let m = 0; m < 12; m++) {
      const pid = `v${v}p${m}`;
      rows.purchases.push({ id: pid, date: d(m * 30), dealerId: 'dl', paidNow: 1000000 });
      rows.moves.push({ id: `v${v}b${m}`, kind: 'buy', purchaseId: pid, date: d(m * 30), itemId: 'npk', qty: 4, price: 2600000 });
    }
    rows.sales.push({ id: `v${v}h`, kind: 'thu', date: d(40), seasonId: 'vu', plotIds: lots, product: 'Tiêu khô', qty: 4000 });
    rows.sales.push({ id: `v${v}s`, kind: 'ban', date: d(30), seasonId: 'vu', product: 'Tiêu khô', qty: 3800, price: 140000, received: 532000000, buyer: 'Thương lái Năm' });
  }
  await wipe();
  for (const [s, arr] of Object.entries(rows)) await db.putMany(s, arr);
  await store.load(); await tick(30);
}

const ms = f => { const t = performance.now(); f(); return performance.now() - t; };
const draw = h => ms(() => { w.location.hash = h; w.dispatchEvent(new w.HashChangeEvent('hashchange')); });
const SCREENS = ['hom-nay', 'nhat-ky', 'kho', 'nhan-cong', 'chi-phi', 'thu-hoach', 'lich', 'ke-hoach', 'cai-dat', 'so-do'];

/** Đo một lượt trên sổ đang mở: mỗi việc lấy lần nhanh nhất trong 2 lần (lần đầu có thể chậm vì mới nạp mã) */
async function do1() {
  const r = {};
  const best = async (k, f) => { let m = Infinity; for (let i = 0; i < 2; i++) { m = Math.min(m, await f()); await tick(5); } r[k] = Math.round(m); };
  for (const s of SCREENS) await best('màn ' + s, () => draw('#' + s));
  await best('tính chi phí cả vụ', () => ms(() => store.costs(S.seasons[0].from, S.seasons[0].to, 'use')));
  await best('lời lỗ cả vụ', () => ms(() => seasonReport(S.seasons[0])));
  await best('mở hộp ghi ca', () => { const t = ms(() => openShift(null, { type: 'phun' })); $('#sheet [data-close]')?.click(); return t; });
  await best('lưu một ca', async () => {
    const t = performance.now();
    await store.saveShift({ id: 'ca-do', date: today(), type: 'khac', plotIds: [S.plots[0].id], materials: [], labor: [], other: 100000, note: '' });
    return performance.now() - t;
  });
  await best('chuẩn bị xuất Excel', () => ms(() => exportSheets()));
  return r;
}

// Mức cho phép trên sổ 100 vườn (mili giây). Đo trên máy thử lúc viết bài: mỗi màn dưới khoảng 300 ms.
const MUC = { man: 1500, tinh: 1500, ca: 1500, excel: 4000 };
const muc = k => k.startsWith('màn') ? MUC.man : k.includes('Excel') ? MUC.excel : k.includes('ca') ? MUC.ca : MUC.tinh;

let nho, lon;
test('sổ 20 vườn (100 lô)', async () => { await dung(20); nho = await do1(); });
test('sổ 100 vườn (500 lô): mọi việc dưới mức cho phép', async () => {
  await dung(100); lon = await do1();
  console.log('Thời gian (ms)  20 vườn → 100 vườn');
  for (const k of Object.keys(lon)) console.log(`  ${k.padEnd(22)} ${String(nho[k]).padStart(6)} → ${String(lon[k]).padStart(6)}`);
  const cham = Object.entries(lon).filter(([k, v]) => v > muc(k)).map(([k, v]) => `${k}: ${v} ms (mức ${muc(k)} ms)`);
  assert.deepEqual(cham, [], 'việc chậm quá mức với sổ 100 vườn');
});
test('sổ lớn gấp 5 không chậm hơn gấp 10 (không tính lặp lồng nhau)', () => {
  // Việc quá nhanh thì tỉ lệ nhiễu, chỉ so khi sổ lớn mất từ 40 ms trở lên
  const xau = Object.keys(lon).filter(k => lon[k] >= 40 && lon[k] > 10 * Math.max(nho[k], 4)).map(k => `${k}: ${nho[k]} → ${lon[k]} ms`);
  assert.deepEqual(xau, [], 'chậm đi nhiều hơn số liệu tăng');
});
test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
