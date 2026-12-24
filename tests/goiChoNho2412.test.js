// Dùng thử vai nông dân 23/12/2026, gói chỗ nhỏ: lô mới đoán cây theo tên, lô cây khác không mượn "Cà phê tươi",
// hỏi nông sản lạ thì nút chính là Sửa lại, trả đại lý dư thì hỏi trước và ghi "Trả dư" thay vì số âm, chữ "trụ" theo loại cây.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, view, go } = env;
after(() => env.close());
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const type = (el, v) => { el.value = v; el.dispatchEvent(new env.w.Event('input', { bubbles: true })); };

test('lô mới: gõ tên "Lô tiêu ..." thì chọn sẵn Tiêu; tự chọn cây rồi mà tên khác cây thì hỏi trước khi lưu', async () => {
  await tick(100);
  await store.save('plots', { id: 'cf', name: 'Lô cà phê', crop: 'ca_phe', trees: 1000 });
  const { openPlot } = await import('../js/views/settings.js');
  openPlot(); await tick();
  assert.equal($('#p-crop').value, 'ca_phe', 'mặc định theo cây chính');
  type($('#p-name'), 'Lô tiêu mới'); await tick();
  assert.equal($('#p-crop').value, 'tieu', 'tên có chữ tiêu thì chọn sẵn Tiêu');
  assert.match($('#sheet legend').textContent, /Sơ đồ trụ/);
  $('#p-crop').value = 'sau_rieng'; $('#p-crop').dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick();
  assert.match($('#sheet legend').textContent, /Sơ đồ cây/, 'sầu riêng gọi là cây, không gọi là trụ');
  type($('#p-name'), 'Lô tiêu mới 2'); await tick();
  assert.equal($('#p-crop').value, 'sau_rieng', 'đã tự chọn cây thì không đổi nữa');
  click($('#sheet [data-save]')); await tick();
  assert.ok($('#ask').open, 'tên có chữ tiêu mà chọn sầu riêng thì hỏi');
  assert.match($('#ask').textContent, /Tên lô có chữ tiêu mà cây trồng chọn sầu riêng/);
  click($('#ask [data-a="0"]')); await tick();
  assert.ok(!S.plots.some(p => p.name === 'Lô tiêu mới 2'), 'bấm Thôi thì chưa lưu');
  $('#sheet').close();
});

test('lô Cây khác hái lần đầu: ô nông sản để trống, không mượn "Cà phê tươi"; ghi nhầm thì nút chính là Sửa lại', async () => {
  await store.save('plots', { id: 'ck', name: 'Lô bơ', crop: 'khac', trees: 50 });
  const { harvestProductFor } = await import('../js/sales.js');
  assert.equal(harvestProductFor(['cf']), 'Cà phê tươi');
  assert.equal(harvestProductFor(['ck']), '', 'cây khác chưa ghi lần nào thì để trống');
  const { openHarvest } = await import('../js/views/harvestForms.js');
  openHarvest(null, { plotIds: ['ck'] }); await tick();
  assert.equal($('#h-product').value, '');
  $('#h-product').value = 'Cà phê tươi'; $('#h-qty').value = '100';
  click($('#sheet [data-save]')); await tick();
  assert.ok($('#ask').open, 'nông sản không hợp cây của lô thì hỏi');
  const first = $('#ask [data-a="0"]');
  assert.equal(first.textContent, 'Sửa lại');
  assert.ok(first.classList.contains('pri'), 'nút xanh là Sửa lại, không phải Vẫn lưu');
  click(first); await tick();
  assert.ok(!S.sales.some(x => x.qty === 100), 'bấm Sửa lại thì chưa ghi');
  $('#h-product').value = 'Bơ'; click($('#sheet [data-save]')); await tick(30);
  assert.ok(S.sales.some(x => x.product === 'Bơ' && x.qty === 100));
  assert.equal(harvestProductFor(['ck']), 'Bơ', 'lần sau nhớ Bơ cho lô cây khác');
});

test('trả đại lý nhiều hơn số nợ thì hỏi trước; trả dư thì ghi "Trả dư", không ghi "Còn nợ -500.000 đ"', async () => {
  await store.save('dealers', { id: 'bt', name: 'Đại lý Ba Tâm', phone: '' });
  await store.save('dealerPays', { id: 'x1', dealerId: 'bt', amount: 500000, date: '2026-12-01', note: '' });
  const { renderDealers } = await import('../js/views/dealers.js');
  const box = env.w.document.createElement('div'); env.w.document.body.append(box);
  renderDealers(box);
  click(box.querySelector('[data-dealer="bt"]')); await tick();
  box.remove();
  assert.match($('#sheet').textContent, /Trả dư\s*500\.000/);
  assert.doesNotMatch($('#sheet').textContent, /-500\.000|−500\.000 đ\s*$/);
  click($('#sheet [data-pay]')); await tick();
  $('#dp-amt').value = '200.000';
  click($('#sheet [data-save]')); await tick();
  assert.ok($('#ask').open, 'đã trả đủ mà ghi thêm thì hỏi');
  click($('#ask [data-a="0"]')); await tick();
  assert.equal(S.dealerPays.filter(p => p.dealerId === 'bt').length, 1, 'bấm Thôi thì không ghi');
  $('#sheet').close();
});

test('thẻ làm tiếp ở vườn sầu riêng gọi "sơ đồ cây", không gọi "sơ đồ trụ"', async () => {
  for (const p of [...S.plots]) await store.remove('plots', p.id);
  await store.save('plots', { id: 'sr', name: 'Lô sầu riêng', crop: 'sau_rieng', trees: 120 });
  await go('#hom-nay');
  assert.match(view(), /Vẽ sơ đồ cây \(không bắt buộc\)/);
  assert.doesNotMatch(view(), /Vẽ sơ đồ trụ/);
  await tick();
});
