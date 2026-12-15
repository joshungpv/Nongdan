// Dùng thử 15/12/2026, vai chị Lan: vườn 3 lô tiêu và 1 lô cà phê đang hái.
// Lời lỗ tính theo cây, người mua trả thêm thì hết nợ, gõ số kiểu Việt, nút Thu hoạch ghi số ký, báo có bản mới.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, set, errors } = env;
after(() => env.close());
const sales = await import('../js/sales.js');
const { toNum, toMoney } = await import('../js/util.js');
const sheetText = () => env.text($('#sheet'));
const click = el => { assert.ok(el, 'có nút'); el.click(); };

test('gõ số kiểu Việt: dấu chấm ngăn nghìn, tr, triệu, k, tấn', () => {
  assert.equal(toNum('1.300'), 1300);
  assert.equal(toNum('2.400'), 2400);
  assert.equal(toNum('1,5'), 1.5);
  assert.equal(toNum('0.250'), 0.25, 'số 0 đứng đầu là số lẻ');
  assert.equal(toNum('2.5'), 2.5);
  assert.equal(toNum('1,2 tấn'), 1200);
  assert.equal(toNum('3 tạ'), 300);
  assert.equal(toMoney('50tr'), 50000000);
  assert.equal(toMoney('1,5 triệu'), 1500000);
  assert.equal(toMoney('1tr2'), 1200000);
  assert.equal(toMoney('500k'), 500000);
  assert.equal(toMoney('112.000'), 112000);
  assert.equal(toMoney('150,000'), 150000);
  assert.equal(toMoney('50.000.000 đ'), 50000000);
  assert.equal(toMoney('2 tỷ'), 2000000000);
});

test('Hôm nay › Thu hoạch: chọn lô cà phê thì ra Cà phê tươi, gõ 2.400 ký, rồi ghi luôn ca công hái', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ 2026', from: '2026-04-01', to: '2027-03-31' });
  for (const [id, name] of [['t1', 'Lô tiêu 1'], ['t2', 'Lô tiêu 2'], ['t3', 'Lô tiêu 3']]) await store.save('plots', { id, name, crop: 'tieu', trees: 600 });
  await store.save('plots', { id: 'cf', name: 'Rẫy cà phê', crop: 'ca_phe', trees: 1000 });
  const shift = (id, plotIds, other) => store.saveShift({ id, date: '2026-10-01', type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: 'Phân thuốc', note: '', photoIds: [], recipeId: '', tanks: '' });
  await shift('s1', ['t1', 't2', 't3'], 37460000);
  await shift('s2', ['cf'], 2000000);
  await tick();
  await go('#hom-nay');
  click($('#view [data-q="thu"]')); await tick();
  assert.ok(sheetText().includes('Ghi thu hoạch'), 'mở form ghi số ký, không phải form ghi công');
  assert.ok($('#h-labor').checked, 'đánh sẵn ghi luôn ca công hái');
  click($('#sheet [data-plot="cf"]')); await tick();
  assert.equal($('#h-product').value, 'Cà phê tươi', 'nông sản theo cây của lô');
  set($('#h-qty'), '2.400');
  set($('#h-season'), 'v', 'change');
  click($('#sheet [data-save]')); await tick(80);
  const h = S.sales.find(x => x.kind === 'thu');
  assert.equal(h.qty, 2400, '"2.400" là hai nghìn bốn trăm ký');
  assert.deepEqual(h.plotIds, ['cf']);
  assert.ok($('#sheet').open && sheetText().includes('Thêm ca làm'), 'mở tiếp form ca công hái');
  assert.match($('#sheet textarea, #sheet [id$="note"]')?.value || sheetText(), /Hái 2\.400 kg Cà phê tươi/);
  $('#sheet').close();

  // Lần sau: nhớ lô và nông sản
  const { openHarvest } = await import('../js/views/harvestForms.js');
  openHarvest(); await tick();
  assert.equal($('#sheet [data-plot="cf"]').getAttribute('aria-pressed'), 'true', 'nhớ lô lần trước');
  assert.equal($('#h-product').value, 'Cà phê tươi');
  assert.ok(!$('#h-labor').checked, 'mở từ màn khác thì không đánh sẵn ca công');
  // Lô tiêu mà ghi cà phê thì hỏi lại
  set($('#h-product'), 'Cà phê tươi');
  click($('#sheet [data-plot="cf"]')); await tick();
  click($('#sheet [data-plot="t1"]')); await tick();
  assert.equal($('#h-product').value, 'Cà phê tươi', 'đã tự gõ thì không đổi theo lô');
  set($('#h-qty'), '10');
  click($('#sheet [data-save]')); await tick(30);
  assert.ok($('#ask').open && env.text($('#ask')).includes('Lô tiêu 1 trồng tiêu'), 'hỏi khi lô và nông sản không khớp');
  $('#ask [data-a="0"]').click(); await tick(30);
  assert.equal(S.sales.filter(x => x.kind === 'thu').length, 1, 'bấm Thôi thì chưa lưu');
  $('#sheet').close();
});

test('bán cà phê, nhận "50tr", người mua trả thêm "4tr": lời lỗ tách theo cây, còn nợ đúng', async () => {
  await go('#thu-hoach');
  click($('#view [data-sale]')); await tick();
  assert.equal($('#s-product').value, 'Cà phê tươi', 'bán: mặc định thứ còn trong nhà');
  set($('#s-product'), 'Cà phê nhân'); set($('#s-qty'), '500'); set($('#s-price'), '112.000');
  set($('#h-season'), 'v', 'change');
  const full = $('#s-full'); full.checked = false; full.dispatchEvent(new w.Event('change', { bubbles: true }));
  set($('#s-rec'), '50tr'); set($('#s-buyer'), 'Chú Ba');
  assert.ok(env.text($('#s-total')).includes('56.000.000') && env.text($('#s-total')).includes('còn thiếu 6.000.000'));
  click($('#sheet [data-save]')); await tick(30);
  assert.ok($('#ask').open && env.text($('#ask')).includes('Trong nhà đang có 0 kg Cà phê nhân'), 'nhắc khi trong nhà không có hàng đem bán');
  $('#ask [data-a="1"]').click(); await tick(80);
  const b = S.sales.find(x => x.kind === 'ban');
  assert.equal(b.received, 50000000, '"50tr" là năm mươi triệu');

  click($('#view [data-receive="Chú Ba"]')); await tick();
  set($('#r-amt'), '4tr');
  click($('#sheet [data-save]')); await tick(80);

  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v'));
  assert.equal(r.owed, 2000000, 'thẻ trên cùng trừ cả lần trả sau');
  assert.equal(sales.buyerOwed('Chú Ba'), 2000000);
  const cf = r.crops.find(g => g.crop === 'ca_phe'), tieu = r.crops.find(g => g.crop === 'tieu');
  assert.equal(cf.cost, 2000000, 'chi phí cà phê chỉ lấy lô cà phê');
  assert.equal(cf.profit, 54000000);
  assert.equal(Math.round(cf.costPerKg), 833, '2 triệu / 2.400 kg tươi');
  assert.equal(tieu.cost, 37460000);
  assert.equal(tieu.revenue, 0);
  assert.equal(r.costPerKg, 0, 'không còn giá mỗi ký tính trên chi phí cả vườn');

  const v = env.view();
  assert.ok(v.includes('Cả vườn') && v.includes('Lời 16.540.000 đ'), 'tổng cả vườn vẫn hiện, ghi rõ là cả vườn');
  assert.ok(v.includes('Cà phê') && v.includes('Lời 54.000.000 đ'), 'lời riêng cà phê');
  assert.ok(v.includes('Chưa bán · đã chi 37.460.000 đ'), 'tiêu chưa bán');
  assert.ok(v.includes('Làm ra mỗi ký Cà phê tươi tốn khoảng 833 đ') && v.includes('chi phí các lô cà phê'));
  assert.ok(!v.includes('16.442'), 'không chia chi phí cả vườn cho cà phê');
  assert.ok(v.includes('còn 2.000.000 đ người mua chưa trả') || v.includes('2.000.000 đ người mua chưa trả'));
  assert.ok(!v.includes('còn thiếu 6.000.000'), 'dòng bán cũng trừ lần trả sau');
  assert.ok(v.includes('còn thiếu 2.000.000'));
});

test('báo có bản mới khi trình duyệt tải xong bản app mới', async () => {
  const { watchUpdates, updateBar } = await import('../js/update.js');
  const fake = (controller) => {
    const t = new w.EventTarget();
    t.controller = controller; t.register = () => Promise.resolve({ update: () => Promise.resolve() });
    return t;
  };
  let shown = 0;
  const first = fake(null);
  watchUpdates(first, () => shown++);
  first.dispatchEvent(new w.Event('controllerchange')); await tick(5);
  assert.equal(shown, 0, 'lần đầu cài app thì không báo');
  const sw = fake({});
  watchUpdates(sw, () => shown++);
  sw.dispatchEvent(new w.Event('controllerchange')); sw.dispatchEvent(new w.Event('controllerchange')); await tick(5);
  assert.equal(shown, 1, 'có bản mới thì báo một lần');
  let reloaded = 0;
  updateBar(() => reloaded++);
  assert.ok(env.text($('#updateBar')).includes('Có bản mới của Nongdan'));
  $('#updateBar [data-reload]').click();
  assert.equal(reloaded, 1);
  $('#updateBar [data-later]').click();
  assert.equal($('#updateBar'), null, 'bấm ✕ thì ẩn');
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
