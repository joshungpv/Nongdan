// Thu hoạch và bán: sản lượng, người mua còn nợ, lời lỗ mỗi vụ
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, set, errors } = env;
after(() => env.close());
const view = env.view;
const sales = await import('../js/sales.js');

const shift = (id, date, plotIds, other) => store.saveShift({ id, date, type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: 'Chi phí', note: '', photoIds: [], recipeId: '', tanks: '' });

test('tính lời lỗ một vụ, chi phí và tiền bán theo lô', async () => {
  await store.save('seasons', { id: 'v26', name: 'Vụ 2026–2027', from: '2026-04-01', to: '2027-03-31' });
  await store.save('plots', { id: 'l1', name: 'Lô 1', crop: 'tieu', trees: 700 });
  await store.save('plots', { id: 'l2', name: 'Lô 2', crop: 'tieu', trees: 500 });
  await shift('c1', '2026-05-01', ['l1'], 30000000);
  await shift('c2', '2026-06-01', ['l2'], 20000000);
  await shift('c3', '2026-07-01', [], 10000000);
  const save = r => store.save('sales', { note: '', ...r });
  await save({ id: 't1', kind: 'thu', date: '2027-02-10', seasonId: 'v26', plotIds: ['l1'], product: 'Tiêu khô', qty: 2100 });
  await save({ id: 't2', kind: 'thu', date: '2027-02-20', seasonId: 'v26', plotIds: ['l2'], product: 'tiêu khô', qty: 900 });
  // Bán sau khi hết vụ nhưng ghi là của vụ 2026–2027
  await save({ id: 'b1', kind: 'ban', date: '2027-03-15', seasonId: 'v26', product: 'Tiêu khô', qty: 2000, price: 140000, buyer: 'Thương lái Năm', received: 280000000 });
  await save({ id: 'b2', kind: 'ban', date: '2027-05-02', seasonId: 'v26', product: 'Tiêu khô', qty: 500, price: 150000, buyer: 'Đại lý Ba Mến', received: 30000000 });
  await save({ id: 'p1', kind: 'thu_tien', date: '2027-05-20', buyer: 'đại lý ba mến', amount: 15000000 });
  await tick();

  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v26'));
  assert.equal(r.cost, 60000000, 'chi phí cả vụ');
  assert.equal(r.revenue, 2000 * 140000 + 500 * 150000, 'tiền bán gồm cả lần bán sau khi hết vụ');
  assert.equal(r.profit, 355000000 - 60000000);
  assert.equal(r.owed, 75000000 - 30000000 - 15000000, 'còn nợ: trừ cả lần người mua trả thêm về sau');
  assert.equal(r.received, 355000000 - 30000000);
  assert.equal(r.products.length, 1, 'gộp tên viết hoa viết thường');
  assert.equal(r.products[0].harvested, 3000);
  assert.equal(Math.round(r.costPerKg), 20000, 'mỗi ký tốn 60 triệu / 3000 kg');
  assert.equal(Math.round(r.products[0].avgPrice), 142000);
  const l1 = r.plots.find(p => p.id === 'l1');
  assert.equal(l1.kg, 2100);
  assert.equal(Math.round(l1.cost), Math.round(30000000 + 10000000 * 700 / 1200), 'chi lô gồm phần ca không chọn lô, chia theo số trụ');
  assert.equal(Math.round(l1.revenueEst), 2100 * 142000, 'ước tiền bán lô theo giá trung bình');
  assert.equal(r.plots.find(p => p.id === '_all')?.cost || 0, 0, 'vườn một loại cây: ca không chọn lô đã chia hết vào các lô');
  assert.equal(Math.round(r.plots.reduce((a, p) => a + p.cost, 0)), 60000000, 'cộng chi các lô bằng chi cả vụ');
  assert.deepEqual(r.unsold, [{ product: 'Tiêu khô', qty: 500, value: 500 * 142000 }], 'còn 500 kg chưa bán');

  assert.equal(sales.buyerOwed('Đại lý Ba Mến'), 45000000 - 15000000, 'trả thêm trừ vào nợ, tên không phân biệt hoa thường');
  assert.equal(sales.buyerOwed('Thương lái Năm'), 0);
  assert.deepEqual(sales.buyersOwing().map(b => b.name), ['Đại lý Ba Mến']);
  assert.deepEqual(sales.inStock(), [{ product: 'Tiêu khô', qty: 500 }]);
  assert.ok(sales.productOptions().includes('Tiêu khô') && sales.productOptions().includes('Tiêu tươi'), 'gợi ý theo cây trồng');
});

test('màn Thu hoạch & bán: ghi bán còn thiếu tiền, rồi ghi người mua trả', async () => {
  await go('#thu-hoach');
  const pick = $('#h-pick'); pick.value = 'v26'; pick.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  assert.ok(view().includes('Lời 295.000.000 đ'), 'thấy lời cả vụ: ' + view().slice(0, 300));
  assert.ok(view().includes('Làm ra mỗi ký Tiêu khô tốn khoảng 20.000 đ'));
  assert.ok(view().includes('kg/trụ'), 'tiêu tính theo trụ');
  assert.ok(view().includes('Người mua còn nợ') && view().includes('Đại lý Ba Mến'));

  $('[data-sale]').click(); await tick();
  set($('#s-product'), 'Tiêu khô'); set($('#s-qty'), '100'); set($('#s-price'), '150.000');
  set($('#h-season'), 'v26', 'change');
  const full = $('#s-full'); full.checked = false; full.dispatchEvent(new w.Event('change', { bubbles: true }));
  set($('#s-rec'), '5000000');
  assert.ok($('#s-total').textContent.includes('15.000.000') && $('#s-total').textContent.includes('còn thiếu 10.000.000'), 'tính thành tiền và còn thiếu khi đang gõ');
  $('[data-save]').click(); await tick();
  assert.ok($('#sheet').open, 'còn thiếu tiền mà chưa ghi người mua thì chưa lưu');
  set($('#s-buyer'), 'Chú Sáu');
  $('[data-save]').click(); await tick(60);
  const s = S.sales.find(x => x.buyer === 'Chú Sáu');
  assert.ok(s && s.received === 5000000 && s.qty === 100 && s.price === 150000 && s.seasonId === 'v26');
  assert.equal(sales.buyerOwed('Chú Sáu'), 10000000);

  $('[data-receive="Chú Sáu"]').click(); await tick();
  assert.equal($('#r-amt').value, '10.000.000', 'điền sẵn số còn thiếu, có dấu chấm');
  $('[data-save]').click(); await tick(60);
  assert.equal(sales.buyerOwed('Chú Sáu'), 0);
  assert.ok(!view().includes('data-receive="Chú Sáu"'));

  // Ghi thu hoạch có chọn lô
  $('[data-harvest]').click(); await tick();
  assert.equal($('[data-plot="l2"]').getAttribute('aria-pressed'), 'true', 'chọn sẵn lô của lần thu hoạch ghi gần nhất');
  assert.equal($('[data-plot="l1"]').getAttribute('aria-pressed'), 'false');
  set($('#h-product'), 'Tiêu khô'); set($('#h-qty'), '50');
  $('[data-save]').click(); await tick(60);
  assert.ok(S.sales.some(x => x.kind === 'thu' && x.qty === 50 && x.plotIds[0] === 'l2'));
  // Màn Chi phí, xem theo vụ, có lời lỗ
  await go('#chi-phi');
  $('[data-m="vu"]').click(); await tick();
  const sel = $('#season'); sel.value = 'v26'; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  assert.ok(view().includes('Lời lỗ') && view().includes('Xem thu hoạch & bán'));
  assert.equal(errors.length, 0, errors.join('\n'));
});

test('sao lưu và Google Sheets có bảng thu hoạch và bán', async () => {
  assert.ok(store.DATA.includes('sales'));
  const { upgrade, SCHEMA } = await import('../js/migrate.js');
  assert.ok(SCHEMA >= 3);
  const up = upgrade({ version: 2, stores: { plots: [{ id: 'x', name: 'Lô' }], sales: [{ id: 's', kind: 'thu', qty: 1, plotIds: 'x' }] } }, store.DATA);
  assert.deepEqual(up.stores.sales[0].plotIds, ['x']);
  assert.deepEqual(upgrade({ version: 2, stores: {} }, store.DATA).stores.sales, [], 'file cũ chưa có bảng thì thành rỗng');
  assert.ok(fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8').includes("sales: 'Thu hoạch và bán'"));
});
