// Dùng thử 22/12/2026 (vai anh Năm, không tài khoản): vườn tiêu 2 lô, có ca Cả vườn, mới hái một lô (tiêu tươi chưa phơi).
// "Làm ra mỗi ký" phải gồm phần chi phí Cả vườn chia cho lô đã hái, khớp "chi … tr" của lô đó ở Theo lô.
// Trước đây app chỉ lấy chi phí riêng của lô: 5,1 tr / 1.800 kg = 2.833 đ, đúng phải là 6,6 tr / 1.800 kg = 3.667 đ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, go } = env;
after(() => env.close());
const sales = await import('../js/sales.js');
const { today, addDays } = await import('../js/util.js');
const t = today();

test('mới hái một lô tiêu tươi: giá thành mỗi ký gồm phần chi phí Cả vườn của lô đó', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 165) });
  await store.save('plots', { id: 'nha', name: 'Lô trước nhà', crop: 'tieu', trees: 600 });
  await store.save('plots', { id: 'suoi', name: 'Rẫy dưới suối', crop: 'tieu', trees: 380 });
  const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -10), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await shift('rieng', ['nha'], 5100000);
  await shift('chung', [], 2450000); // Cả vườn: 1,5 tr về Lô trước nhà, 950k về Rẫy dưới suối
  await store.save('sales', { id: 'h1', kind: 'thu', date: t, seasonId: 'v', plotIds: ['nha'], product: 'Tiêu tươi', qty: 1800 });
  await tick();

  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v'));
  const tieu = r.crops.find(g => g.crop === 'tieu');
  assert.deepEqual(tieu.partial, { done: 1, of: 2, dry: false });
  assert.equal(Math.round(tieu.perKgCost), 6600000, 'chi phí lô đã hái gồm 1,5 tr phần Cả vườn');
  assert.equal(Math.round(tieu.costPerKg), 3667, '6,6 tr / 1.800 kg');

  await go('#thu-hoach');
  assert.match(env.view(), /Làm ra mỗi ký Tiêu tươi tốn khoảng 3\.667 đ/);
  assert.match(env.view(), /chi 6,6 tr/, 'khớp số chi ở Theo lô');
});
