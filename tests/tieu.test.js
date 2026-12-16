// Dùng thử 15/12/2026, vai anh Tư: vườn 3 lô tiêu, đang hái lô 3.
// Phơi tươi ra khô, giá thành theo hàng khô và lô đã hái, thêm người hái trả theo ký,
// Hôm nay mùa hái, "trụ", Cẩm nang theo cây của vườn, số có dấu chấm, cài đồng bộ trên điện thoại.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, set, errors, shared } = env;
after(() => env.close());
const sales = await import('../js/sales.js');
const { today, addDays, numIn } = await import('../js/util.js');
const sheetText = () => env.text($('#sheet'));
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const t = today();

test('vườn tiêu: hái 1.500 kg tươi ở lô 3, phơi ra 540 kg khô, kg/trụ và giá thành theo hàng khô', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 165) });
  for (const id of ['t1', 't2', 't3']) await store.save('plots', { id, name: 'Lô tiêu ' + id.slice(1), crop: 'tieu', trees: 500 });
  const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -60), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: 'Phân thuốc', note: '', photoIds: [], recipeId: '', tanks: '' });
  await shift('c1', ['t1'], 10000000); await shift('c2', ['t2'], 10000000); await shift('c3', ['t3'], 27000000);
  await store.save('flowers', { id: 'f', date: addDays(t, -150), days: 180, plotId: 't3', note: '' });
  await tick();

  const { openHarvest } = await import('../js/views/harvestForms.js');
  openHarvest(); await tick();
  click($('#sheet [data-plot="t3"]')); await tick();
  assert.equal($('#h-product').value, 'Tiêu tươi', 'tiêu mới hái là tiêu tươi');
  set($('#h-qty'), '1.500'); set($('#h-season'), 'v', 'change');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(S.sales.find(x => x.kind === 'thu').qty, 1500);

  // Hôm nay, đang mùa hái: thẻ Mùa hái đứng đầu, có nút Phơi xong, đợt hoa đã hái thì ẩn
  await go('#hom-nay');
  let v = env.view();
  assert.ok(v.includes('Mùa hái Vụ tiêu') && v.includes('Tiêu tươi: hái 1.500 kg'), 'Hôm nay cho biết đã hái bao nhiêu');
  assert.ok(!v.includes('Trái đang nuôi'), 'đợt hoa đã bắt đầu hái thì không báo trái đang nuôi');
  click($('#view [data-dry]')); await tick();
  assert.ok(sheetText().includes('Ghi phơi xong'));
  assert.equal($('#d-from').value, 'Tiêu tươi');
  assert.equal($('#d-fqty').value, '1.500', 'điền sẵn số tươi trong nhà, có dấu chấm');
  assert.equal($('#d-product').value, 'Tiêu khô');
  assert.equal($('#sheet [data-plot="t3"]').getAttribute('aria-pressed'), 'true', 'lô theo lần hái gần nhất');
  set($('#d-qty'), '540'); set($('#d-season'), 'v', 'change');
  assert.ok(env.text($('#d-ratio')).includes('kg tươi ra 1 kg khô'));
  click($('#sheet [data-save]')); await tick(80);
  assert.ok(!$('#ask').open, 'đủ tươi trong nhà thì không hỏi');
  const p = S.sales.find(x => x.kind === 'phoi');
  assert.deepEqual([p.from, p.fromQty, p.product, p.qty], ['Tiêu tươi', 1500, 'Tiêu khô', 540]);

  assert.equal(sales.stockOf('Tiêu tươi'), 0, 'phơi hết tươi');
  assert.equal(sales.stockOf('Tiêu khô'), 540);
  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v'));
  const tieu = r.crops.find(g => g.crop === 'tieu');
  assert.equal(tieu.main.product, 'Tiêu khô', 'giá thành tính theo hàng khô');
  assert.deepEqual(tieu.partial, { done: 1, part: 0, of: 3, dry: true });
  assert.equal(Math.round(tieu.costPerKg), 50000, 'chỉ chi phí lô 3: 27 triệu / 540 kg');

  await go('#thu-hoach');
  v = env.view();
  assert.ok(v.includes('Phơi 1.500 kg Tiêu tươi ra 540 kg Tiêu khô'), 'dòng phơi trong danh sách');
  assert.ok(v.includes('1,08 kg/trụ'), 'kg/trụ của lô 3 theo hàng khô');
  assert.ok(v.includes('Làm ra mỗi ký Tiêu khô tốn khoảng 50.000') && v.includes('1/3 lô đã phơi'));
});

test('bán 500 kg tiêu khô không bị hỏi, Hôm nay cho biết ai còn nợ', async () => {
  click($('#view [data-sale]')); await tick();
  assert.equal($('#s-product').value, 'Tiêu khô', 'bán: mặc định hàng khô');
  set($('#s-qty'), '500'); set($('#s-price'), '150.000'); set($('#h-season'), 'v', 'change');
  const full = $('#s-full'); full.checked = false; full.dispatchEvent(new env.w.Event('change', { bubbles: true }));
  set($('#s-rec'), '50tr'); set($('#s-buyer'), 'Chú Ba');
  click($('#sheet [data-save]')); await tick(80);
  assert.ok(!$('#ask').open, 'trong nhà đủ hàng thì không hỏi');
  assert.equal(sales.stockOf('Tiêu khô'), 40);
  await go('#hom-nay');
  const v = env.view();
  assert.ok(v.includes('Người mua còn nợ: Chú Ba 25.000.000'), 'thẻ Mùa hái liệt kê người mua còn nợ');
  assert.ok(!v.includes('Người mua còn nợ bạn'), 'không lặp lại trong thẻ tiền nợ');
});

test('ca hái: thêm người hái mới ngay trong form, trả theo ký', async () => {
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(null); await tick();
  click($('#sheet [data-type="thu"]'));
  click($('#sheet [data-add-l]')); await tick();
  set($('#sheet [data-l="workerId"]'), '__new', 'change'); await tick();
  set($('#sheet [data-l="newName"]'), 'Chị Hoa');
  set($('#sheet [data-l="by"]'), 'kg', 'change'); await tick();
  assert.equal($('#sheet [data-l="cong"]').getAttribute('placeholder'), 'Số ký');
  set($('#sheet [data-l="cong"]'), '120'); set($('#sheet [data-l="rate"]'), '5.000');
  click($('#sheet [data-save]')); await tick(80);
  const w = S.workers.find(x => x.name === 'Chị Hoa');
  assert.ok(w, 'tạo người mới');
  assert.equal(+w.rateKg, 5000, 'nhớ giá mỗi ký');
  const l = S.shifts.find(s => s.type === 'thu').labor[0];
  assert.deepEqual([l.workerId, l.by, l.cong, l.amount], [w.id, 'kg', 120, 600000]);
  assert.equal(S.settings.harvestPayBy, 'kg', 'ca hái sau mặc định trả theo ký');
  await go('#nhan-cong');
  assert.ok(env.view().includes('120 kg hái') && env.view().includes('5.000 đ/kg'));
});

test('dữ liệu bản 3 được nâng: dòng công cũ ghi rõ là theo công', async () => {
  const { upgrade, SCHEMA } = await import('../js/migrate.js');
  assert.equal(SCHEMA, 4);
  const up = upgrade({ version: 3, stores: { shifts: [{ id: 'a', labor: [{ workerId: 'w', cong: 1, rate: 300000, amount: 300000 }, { workerId: 'x', by: 'kg', cong: 80, rate: 5000 }] }] } }, store.DATA);
  assert.deepEqual(up.stores.shifts[0].labor.map(l => l.by), ['cong', 'kg']);
});

test('lô tiêu đếm bằng trụ, lô mới chọn sẵn cây chính của vườn', async () => {
  assert.equal(store.mainCrop(), 'tieu');
  const { openPlot } = await import('../js/views/settings.js');
  openPlot(); await tick();
  assert.equal($('#p-crop').value, 'tieu');
  assert.equal(env.text($('#p-treesl')), 'Số trụ');
  set($('#p-crop'), 'ca_phe', 'change');
  assert.equal(env.text($('#p-treesl')), 'Số cây');
  $('#sheet').close();
  openPlot(S.plots.find(x => x.id === 't1')); await tick();
  assert.equal($('#p-trees').value, '500');
  $('#sheet').close();
});

test('số điền sẵn có dấu chấm', () => {
  assert.equal(numIn(600000), '600.000');
  assert.equal(numIn(0), '');
  assert.equal(numIn('1tr2'), '1tr2', 'chữ người dùng gõ thì giữ nguyên');
});

test('Cẩm nang mở đúng cây của vườn, có thêm phần tiêu, vườn cũ được thêm một lần', async () => {
  const { addNewGuide } = await import('../js/views/guide.js');
  await go('#cam-nang');
  assert.equal($('#view [data-crop="tieu"]').getAttribute('aria-pressed'), 'true', 'mở cây chính của vườn');
  const v = env.view();
  assert.ok(v.includes('Phơi và cất giữ tiêu') && v.includes('Trồng dặm, thay trụ') && v.includes('Mùa khô'));
  // Vườn dùng app từ trước: chưa có các phần mới
  for (const g of S.guide.filter(x => x.key)) await store.remove('guide', g.id);
  await store.setSettings({ guideKeys: [] });
  await addNewGuide(); await addNewGuide();
  assert.equal(S.guide.filter(x => x.key === 'tieu-phoi').length, 1, 'thêm một lần, không lặp');
  // Người dùng xoá đi thì không thêm lại
  await store.remove('guide', S.guide.find(x => x.key === 'tieu-phoi').id);
  await addNewGuide();
  assert.equal(S.guide.filter(x => x.key === 'tieu-phoi').length, 0, 'đã xoá thì thôi');
});

test('cài đồng bộ: chỉ cách làm trên điện thoại và báo trước màn cảnh báo của Google', async () => {
  const { openSync } = await import('../js/views/sync.js');
  openSync(); await tick();
  const s = sheetText();
  assert.ok(s.includes('Đang dùng điện thoại?') && s.includes('Trang web cho máy tính'));
  assert.ok(s.includes('Google chưa xác minh ứng dụng này') && s.includes('Nâng cao'));
  click($('#sheet [data-steps]')); await tick();
  assert.ok(shared.copied.includes('Đi tới ... (không an toàn)') && shared.copied.includes('Nongdan/'), 'chép các bước có link app');
  $('#sheet').close();
  assert.ok($$('#view').length);
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
