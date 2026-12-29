// Dùng thử 29/12/2026, sổ 5 vụ tiêu: tiêu để dành bán sau khi hết vụ bị tính cho vụ của ngày bán.
// Nay form bán chọn sẵn vụ cũ nhất còn hàng, hỏi khi vụ đã chọn không đủ hàng, và thẻ lời lỗ báo vụ bán nhiều hơn làm ra.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go, set } = env;
after(() => env.close());
const { saleSeasonFor, stockBySeason, oversold, seasonBalance } = await import('../js/seasonStock.js');

const A = { id: 'vA', name: 'Vụ tiêu 2024–2025', from: '2024-05-01', to: '2025-04-30' };
const B = { id: 'vB', name: 'Vụ tiêu 2025–2026', from: '2025-05-01', to: '2026-04-30' };

test('chọn sẵn vụ cũ nhất còn hàng, không theo ngày bán', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  for (const s of [A, B]) await store.save('seasons', { ...s });
  await store.save('sales', { id: 'pa', kind: 'phoi', date: '2025-03-20', seasonId: 'vA', plotIds: ['p1'], from: 'Tiêu tươi', fromQty: 3000, product: 'Tiêu khô', qty: 1000 });
  await store.save('sales', { id: 'ta', kind: 'thu', date: '2025-02-10', seasonId: 'vA', plotIds: ['p1'], product: 'Tiêu tươi', qty: 3000 });
  await store.save('sales', { id: 'ba', kind: 'ban', date: '2025-04-10', seasonId: 'vA', product: 'Tiêu khô', qty: 600, price: 140000, received: 84000000 });
  await store.save('sales', { id: 'tb', kind: 'thu', date: '2026-02-10', seasonId: 'vB', plotIds: ['p1'], product: 'Tiêu tươi', qty: 2400 });
  await store.save('sales', { id: 'pb', kind: 'phoi', date: '2026-03-20', seasonId: 'vB', plotIds: ['p1'], from: 'Tiêu tươi', fromQty: 2400, product: 'Tiêu khô', qty: 800 });
  assert.deepEqual(stockBySeason('Tiêu khô').map(x => [x.season.id, x.qty]), [['vA', 400], ['vB', 800]]);
  assert.equal(saleSeasonFor('Tiêu khô', '2026-12-29'), 'vA', 'ngày bán không thuộc vụ nào: vẫn chọn vụ còn hàng');
  assert.equal(saleSeasonFor('Tiêu khô', '2024-01-15'), '', 'chưa tới vụ nào có hàng và ngày không thuộc vụ nào thì để theo ngày');

  await go('#thu-hoach');
  $('#view [data-sale]').click(); await tick();
  assert.equal($('#h-season').value, 'vA');
  assert.match(text($('#s-left')), /Vụ tiêu 2024–2025 còn 400 kg Tiêu khô chưa bán\. Vụ tiêu 2025–2026 còn 800 kg/);
});

test('vụ đã chọn không đủ hàng thì hỏi, nói vụ nào còn', async () => {
  set($('#h-season'), 'vB', 'change'); await tick();
  set($('#s-qty'), '900'); set($('#s-price'), '148.000'); set($('#s-buyer'), 'Thương lái Năm');
  $('#sheet [data-save]').click(); await tick(80);
  assert.ok($('#ask').open, 'hỏi trước khi lưu');
  assert.match(text($('#ask')), /Vụ tiêu 2025–2026 còn 800 kg Tiêu khô, ít hơn 900 kg đem bán\. Vụ tiêu 2024–2025 còn 400 kg/);
  $('#ask [data-a="0"]').click(); await tick(60);
  assert.ok(!S.sales.some(s => s.kind === 'ban' && s.qty === 900), 'bấm Thôi thì chưa lưu');
  set($('#s-qty'), '300'); set($('#h-season'), 'vA', 'change'); await tick();
  $('#sheet [data-save]').click(); await tick(80);
  assert.ok(!$('#ask').open, 'vụ đủ hàng thì không hỏi');
  const sold = S.sales.find(s => s.kind === 'ban' && s.qty === 300);
  assert.equal(sold.seasonId, 'vA');
  assert.equal(seasonBalance('Tiêu khô', A).left, 100);
});

test('đổi ngày hay nông sản thì vụ chọn sẵn đổi theo, đã tự chọn vụ thì giữ', async () => {
  $('#view [data-sale]').click(); await tick();
  assert.equal($('#h-season').value, 'vA');
  set($('#s-qty'), '150'); // vụ A còn 100 kg, nhưng vẫn là vụ cũ nhất còn hàng
  set($('#s-date'), '2025-06-01', 'change'); await tick();
  assert.equal($('#h-season').value, 'vA');
  set($('#h-season'), 'vB', 'change'); await tick();
  set($('#s-date'), '2026-12-01', 'change'); await tick();
  assert.equal($('#h-season').value, 'vB', 'đã tự chọn vụ thì không đổi');
  $('#sheet [data-close]')?.click(); await tick();
});

test('vụ bán nhiều hơn làm ra: thẻ lời lỗ nhắc đổi "Của vụ"', async () => {
  await store.save('sales', { id: 'bb', kind: 'ban', date: '2026-07-12', seasonId: 'vB', product: 'Tiêu khô', qty: 1000, price: 150000, received: 150000000 });
  assert.deepEqual(oversold(B).map(o => [o.product, o.made, o.out]), [['Tiêu khô', 800, 1000]]);
  assert.deepEqual(oversold(A), []);
  await go('#hom-nay'); await go('#thu-hoach');
  set($('#h-pick'), 'vB', 'change'); await tick();
  assert.match(text($('#view')), /Vụ này bán 1\.000 kg Tiêu khô, nhiều hơn số làm ra trong vụ \(800 kg\)/);
  set($('#h-pick'), 'vA', 'change'); await tick();
  assert.doesNotMatch(text($('#view')), /nhiều hơn số làm ra/);
});
