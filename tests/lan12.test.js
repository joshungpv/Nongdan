// Sửa sau lần dùng thử 12 trên v30 (vườn tiêu): tiền mỗi dòng vật tư đổi ngay khi gõ, chi từng lô gồm phần chi phí
// Cả vườn cho khớp giá thành, ca chọn nhiều lô chia theo số trụ như chi phí Cả vườn, gọi "trụ"/"cây" theo loại cây.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, go, set, fire } = env;
after(() => env.close());
const { today, addDays } = await import('../js/util.js');
const { openShift } = await import('../js/views/shiftForm.js');
const t = today();
const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -60), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });

test('gõ số lượng vật tư thì tiền của dòng đổi ngay, không chờ rời ô', async () => {
  await store.save('items', { id: 'npk', name: 'NPK', kind: 'phan', unit: 'kg', min: '' });
  await store.save('moves', { id: 'm0', itemId: 'npk', date: addDays(t, -5), qty: 200, price: 3600000, kind: 'open' });
  openShift(null, { type: 'bon' }); await tick();
  $('#sheet [data-add-m]').click(); await tick();
  set($('#sheet [data-m="itemId"]'), 'npk'); await tick();
  const cost = () => $('#sheet [data-cost="0"]').textContent;
  assert.match(cost(), /^0/);
  const qty = $('#sheet [data-m="qty"]');
  qty.value = '150'; fire(qty, 'input'); await tick();
  assert.equal(cost().replace(/\D/g, ''), '2700000', '150 kg × 18.000 đ hiện ngay khi gõ');
  $('#sheet').close();
});

test('ca chọn nhiều lô chia theo số trụ; có lô chưa ghi số trụ thì chia đều', async () => {
  await store.save('plots', { id: 'a', name: 'Lô đồi', crop: 'tieu', trees: 300 });
  await store.save('plots', { id: 'b', name: 'Lô suối', crop: 'tieu', trees: 100 });
  await shift('s1', ['a', 'b'], 4000000);
  let c = store.costs('2000-01-01', '2100-01-01');
  assert.equal(c.plots.a, 3000000, '300/400 trụ');
  assert.equal(c.plots.b, 1000000);
  await store.save('plots', { id: 'b', name: 'Lô suối', crop: 'tieu', trees: '' });
  c = store.costs('2000-01-01', '2100-01-01');
  assert.equal(c.plots.a, 2000000, 'Lô suối chưa ghi số trụ: chia đều');
  assert.equal(c.plots.b, 2000000);
  await store.save('plots', { id: 'b', name: 'Lô suối', crop: 'tieu', trees: 100 });
});

test('theo lô: chi mỗi lô gồm phần chi phí Cả vườn, cộng lại bằng chi cả vụ, nói rõ chia theo số trụ', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 100) });
  for (const m of [...S.moves]) await store.remove('moves', m.id);
  await shift('s2', [], 800000);
  await store.save('sales', { id: 'h1', kind: 'thu', date: addDays(t, -20), product: 'Tiêu khô', qty: 300, plotIds: ['a'], seasonId: 'v' });
  await store.save('sales', { id: 'b1', kind: 'ban', date: addDays(t, -1), product: 'Tiêu khô', qty: 100, price: 150000, buyer: 'Thương lái Năm', seasonId: 'v' });
  const { seasonReport } = await import('../js/sales.js');
  const r = seasonReport(S.seasons.find(s => s.id === 'v'));
  const a = r.plots.find(p => p.id === 'a'), b = r.plots.find(p => p.id === 'b');
  assert.equal(Math.round(a.cost), 3000000 + 600000, 'Lô đồi: phần ca hai lô + 3/4 chi phí Cả vườn');
  assert.equal(Math.round(b.cost), 1000000 + 200000);
  assert.ok(!r.plots.some(p => p.id === '_all' && p.cost), 'không còn dòng Cả vườn riêng mang chi phí');
  assert.equal(Math.round(r.plots.reduce((s, p) => s + p.cost, 0)), r.cost);
  await go('#thu-hoach');
  const v = env.view();
  assert.ok(v.includes('Chi mỗi lô đã gồm phần chi phí chung') && v.includes('đã chia cho các lô theo số trụ'), v);
  assert.ok(!v.includes('số gốc'), 'cây tiêu gọi là trụ');
  await store.saveShift({ id: 's3', date: t, type: 'khac', plotIds: ['a'], weather: '', materials: [], labor: [], other: 300000, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await go('#chi-phi');
  assert.ok(env.view().includes('300 trụ') && env.view().includes('/trụ'), 'màn Chi phí cũng gọi là trụ');
  await store.remove('shifts', 's3');
});

test('có lô chưa ghi số trụ thì chia đều và nhắc ghi số trụ', async () => {
  await store.save('plots', { id: 'b', name: 'Lô suối', crop: 'tieu', trees: '' });
  await go('#thu-hoach');
  const v = env.view();
  assert.ok(v.includes('chia đều cho các lô vì Lô suối chưa ghi số trụ') && v.includes('Ghi số trụ của lô ở Cài đặt'), v);
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
