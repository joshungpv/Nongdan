// Dùng thử 29/12/2026, sổ 5 vụ: 45 tr trồng lô mới tính hết vào lời lỗ vụ 2024–2025.
// Nay lô đánh dấu "Lô mới trồng" mà chưa thu hoạch trong vụ thì chi phí để riêng, không trừ vào lời vụ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, text, go, set } = env;
after(() => env.close());
const { seasonResult } = await import('../js/youngPlots.js');
const V = { id: 'v1', name: 'Vụ tiêu 2024–2025', from: '2024-05-01', to: '2025-04-30' };

test('đánh dấu lô mới trồng ở Sửa lô', async () => {
  await store.save('plots', { id: 'nha', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  await store.save('plots', { id: 'moi', name: 'Lô mới', crop: 'tieu', trees: 250, year: '2024' });
  await store.save('seasons', V);
  await go('#cai-dat');
  $('#view [data-plot="moi"]').click(); await tick();
  $('#p-young').checked = true;
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(store.byId('plots', 'moi').young, true);
});

test('chi phí lô mới chưa thu hoạch không trừ vào lời vụ; có thu hoạch thì tính lại', async () => {
  await store.saveShift({ id: 'trong', date: '2024-06-05', type: 'khac', plotIds: ['moi'], materials: [], labor: [], other: 45000000, photoIds: [] });
  await store.saveShift({ id: 'bon', date: '2024-07-01', type: 'bon', plotIds: ['nha'], materials: [], labor: [], other: 30000000, photoIds: [] });
  await store.save('sales', { id: 't1', kind: 'thu', date: '2025-02-01', seasonId: 'v1', plotIds: ['nha'], product: 'Tiêu khô', qty: 1500 });
  await store.save('sales', { id: 'b1', kind: 'ban', date: '2025-04-01', seasonId: 'v1', product: 'Tiêu khô', qty: 1500, price: 100000, received: 150000000 });
  const r = seasonResult(V);
  assert.equal(r.young.cost, 45000000);
  assert.deepEqual(r.young.names, ['Lô mới']);
  assert.equal(r.cost, 30000000);
  assert.equal(r.profit, 120000000);
  await go('#hom-nay'); await go('#thu-hoach');
  set($('#h-pick'), 'v1', 'change'); await tick();
  assert.match(text($('#view')), /Chi phí lô mới trồng chưa cho trái \(Lô mới\) 45\.000\.000 đ để riêng/);
  assert.match(text($('#view')), /Lời 120\.000\.000 đ/);
  // Năm sau lô mới có trái: tính như lô thường dù còn dấu
  await store.save('sales', { id: 't2', kind: 'thu', date: '2025-03-01', seasonId: 'v1', plotIds: ['moi'], product: 'Tiêu khô', qty: 10 });
  assert.equal(seasonResult(V).young, null);
  assert.equal(seasonResult(V).cost, 75000000);
  await tick(100);
});
