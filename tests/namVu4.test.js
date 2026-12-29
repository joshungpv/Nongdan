// Dùng thử 29/12/2026, sổ 5 vụ: không có chỗ so sánh các vụ. Nay Thu hoạch & bán có thẻ So sánh các vụ:
// số ký làm ra, ký mỗi trụ, giá thành, giá bán trung bình, lời lỗ; bấm một vụ để xem vụ đó.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, $$, text, go } = env;
after(() => env.close());
const { seasonRow } = await import('../js/views/seasonCompare.js');

test('một vụ thì chưa có thẻ, hai vụ thì so sánh từng vụ', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 500 });
  const A = { id: 'vA', name: 'Vụ tiêu 2024–2025', from: '2024-05-01', to: '2025-04-30' };
  await store.save('seasons', A);
  await go('#thu-hoach');
  assert.doesNotMatch(text($('#view')), /So sánh các vụ/);
  const B = { id: 'vB', name: 'Vụ tiêu 2025–2026', from: '2025-05-01', to: '2026-04-30' };
  await store.save('seasons', B);
  await store.save('sales', { id: 'ta', kind: 'thu', date: '2025-02-10', seasonId: 'vA', plotIds: ['p1'], product: 'Tiêu tươi', qty: 3000 });
  await store.save('sales', { id: 'pa', kind: 'phoi', date: '2025-03-01', seasonId: 'vA', plotIds: ['p1'], from: 'Tiêu tươi', fromQty: 3000, product: 'Tiêu khô', qty: 1000 });
  await store.save('sales', { id: 'ba', kind: 'ban', date: '2025-04-10', seasonId: 'vA', product: 'Tiêu khô', qty: 1000, price: 100000, received: 100000000 });
  await store.saveShift({ id: 'ca', date: '2024-08-01', type: 'bon', plotIds: ['p1'], materials: [], labor: [], other: 40000000, photoIds: [] });
  await store.save('sales', { id: 'tb', kind: 'thu', date: '2026-02-10', seasonId: 'vB', plotIds: ['p1'], product: 'Tiêu tươi', qty: 3600 });
  await store.save('sales', { id: 'pb', kind: 'phoi', date: '2026-03-01', seasonId: 'vB', plotIds: ['p1'], from: 'Tiêu tươi', fromQty: 3600, product: 'Tiêu khô', qty: 1200 });
  await store.save('sales', { id: 'bb', kind: 'ban', date: '2026-04-10', seasonId: 'vB', product: 'Tiêu khô', qty: 800, price: 150000, received: 120000000 });
  await store.saveShift({ id: 'cb', date: '2025-08-01', type: 'bon', plotIds: ['p1'], materials: [], labor: [], other: 60000000, photoIds: [] });

  const a = seasonRow(A), b = seasonRow(B);
  assert.equal(a.kg, 1000); assert.equal(a.perTree, 2); assert.equal(a.profit, 60000000); assert.equal(a.avgPrice, 100000);
  assert.equal(b.kg, 1200); assert.equal(b.unsold, 400); assert.equal(b.profit, 60000000);
  await go('#hom-nay'); await go('#thu-hoach');
  const card = $$('#view article').find(x => /So sánh các vụ/.test(text(x)));
  assert.ok(card);
  assert.match(text(card), /Vụ tiêu 2025–2026\s*1\.200 kg Tiêu khô · 2,4 kg\/trụ/);
  assert.match(text(card), /còn 400 kg chưa bán/);
  assert.match(text(card), /Vụ tiêu 2024–2025\s*1\.000 kg Tiêu khô · 2 kg\/trụ/);
});

test('bấm một vụ trong thẻ thì xem vụ đó', async () => {
  $('#view [data-season="vA"]').click(); await tick();
  assert.equal($('#h-pick').value, 'vA');
  assert.match(text($('#view')), /Vụ tiêu 2024–2025 \(01\/05\/2024/);
});
