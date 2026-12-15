// Ba lỗi nhỏ từ lần dùng thử sổ tiêu 15/12/2026 (vườn có cả rẫy cà phê và lô tiêu):
// Phơi xong ở Hôm nay chọn sẵn lô cà phê; ca hái trả theo ký không vào Thu hoạch;
// form ca làm chọn sẵn việc và lô của ca trước.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, go, set, errors } = env;
after(() => env.close());
const sales = await import('../js/sales.js');
const { today, addDays } = await import('../js/util.js');
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const t = today();
const harvests = () => S.sales.filter(x => x.kind === 'thu');

test('Phơi xong ở Hôm nay chọn sẵn tiêu vừa hái, đổi lô thì đổi hàng theo cây', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ 2026', from: addDays(t, -200), to: addDays(t, 165) });
  await store.save('plots', { id: 'cf', name: 'Rẫy cà phê', crop: 'ca_phe', trees: 800 });
  await store.save('plots', { id: 't3', name: 'Lô tiêu 3', crop: 'tieu', trees: 500 });
  // Cà phê tươi còn nhiều ký hơn nhưng hái từ trước, tiêu tươi mới hái hôm qua
  await store.save('sales', { id: 'h1', kind: 'thu', date: addDays(t, -20), seasonId: 'v', plotIds: ['cf'], product: 'Cà phê tươi', qty: 3000, note: '' });
  await store.save('sales', { id: 'h2', kind: 'thu', date: addDays(t, -1), seasonId: 'v', plotIds: ['t3'], product: 'Tiêu tươi', qty: 1500, note: '' });
  await tick();

  await go('#hom-nay');
  click($('#view [data-dry]')); await tick();
  assert.equal($('#d-from').value, 'Tiêu tươi', 'chọn sẵn hàng tươi vừa hái');
  assert.equal($('#d-product').value, 'Tiêu khô');
  assert.ok($('#sheet [data-plot="t3"]').getAttribute('aria-pressed') === 'true', 'chọn sẵn lô vừa hái tiêu');
  assert.ok($('#sheet [data-plot="cf"]').getAttribute('aria-pressed') !== 'true', 'không chọn rẫy cà phê');

  // Bỏ lô tiêu, chọn rẫy cà phê: hàng tươi, số ký và hàng khô đổi theo
  click($('#sheet [data-plot="t3"]')); await tick();
  click($('#sheet [data-plot="cf"]')); await tick();
  assert.deepEqual([$('#d-from').value, $('#d-fqty').value, $('#d-product').value], ['Cà phê tươi', '3.000', 'Cà phê nhân']);
  // Đã tự gõ hàng tươi thì đổi lô không đổi nữa
  set($('#d-from'), 'Tiêu tươi', 'input');
  click($('#sheet [data-plot="t3"]')); await tick();
  click($('#sheet [data-plot="cf"]')); await tick();
  assert.equal($('#d-from').value, 'Tiêu tươi', 'giữ hàng đã gõ');
});

test('ca hái trả theo ký tự ghi vào Thu hoạch, sửa ca thì sửa theo, xoá ca thì xoá theo', async () => {
  const { openShift } = await import('../js/views/shiftForm.js');
  await store.save('workers', { id: 'w1', name: 'Chị Lan', phone: '', rate: '', rateKg: 4000 });
  const before = harvests().length, tieu0 = sales.stockOf('Tiêu tươi');
  openShift(null, { type: 'thu', date: t, plotIds: ['t3'] }); await tick();
  click($('#sheet [data-add-l]')); await tick();
  set($('#sheet [data-l="workerId"]'), 'w1', 'change'); await tick();
  set($('#sheet [data-l="by"]'), 'kg', 'change'); await tick();
  set($('#sheet [data-l="cong"]'), '250');
  click($('#sheet [data-save]')); await tick(80);
  const sh = S.shifts.find(s => s.type === 'thu' && s.date === t);
  const h = harvests().find(x => x.shiftId === sh.id);
  assert.ok(h, 'có lần thu hoạch gắn với ca');
  assert.deepEqual([h.product, h.qty, h.plotIds, h.seasonId], ['Tiêu tươi', 250, ['t3'], 'v']);
  assert.equal(harvests().length, before + 1);
  assert.equal(sales.stockOf('Tiêu tươi'), tieu0 + 250, 'tiêu tươi trong nhà tăng 250 kg');

  // Sửa số ký trong ca: không ghi thêm dòng, số ký đổi theo
  openShift(S.shifts.find(s => s.id === sh.id)); await tick();
  set($('#sheet [data-l="cong"]'), '300');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(harvests().length, before + 1, 'không ghi trùng');
  assert.equal(harvests().find(x => x.shiftId === sh.id).qty, 300);

  // Xoá ca: lần thu hoạch tự ghi cũng xoá
  openShift(S.shifts.find(s => s.id === sh.id)); await tick();
  click($('#sheet [data-del]')); await tick();
  assert.ok($('#ask').open && $('#ask').textContent.includes('cũng xoá theo'), 'báo trước xoá luôn số ký hái');
  $('#ask [data-a="1"]').click(); await tick(80);
  assert.equal(harvests().length, before);
  assert.equal(sales.stockOf('Tiêu tươi'), tieu0);
});

test('ghi thu hoạch trước rồi ghi ca hái theo ký thì không bị tính hai lần', async () => {
  const { openHarvest } = await import('../js/views/harvestForms.js');
  const before = harvests().length;
  openHarvest(null, { labor: true, plotIds: ['t3'] }); await tick();
  set($('#h-qty'), '400');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(harvests().length, before + 1);
  // Form ca hái mở tiếp, trả theo ký
  click($('#sheet [data-add-l]')); await tick();
  set($('#sheet [data-l="workerId"]'), 'w1', 'change'); await tick();
  set($('#sheet [data-l="by"]'), 'kg', 'change'); await tick();
  set($('#sheet [data-l="cong"]'), '400');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(harvests().length, before + 1, 'vẫn chỉ một lần thu hoạch 400 kg');
  // Sửa ca đó sau này cũng không ghi thêm
  const sh = S.shifts.find(s => s.type === 'thu' && s.labor.some(l => l.cong === 400));
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(sh); await tick();
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(harvests().length, before + 1);
});

test('ca hái trả theo công không ghi gì vào Thu hoạch', async () => {
  const { openShift } = await import('../js/views/shiftForm.js');
  const before = harvests().length;
  openShift(null, { type: 'thu', date: addDays(t, -3), plotIds: ['t3'] }); await tick();
  click($('#sheet [data-add-l]')); await tick();
  set($('#sheet [data-l="workerId"]'), 'w1', 'change'); await tick();
  set($('#sheet [data-l="by"]'), 'cong', 'change'); await tick();
  set($('#sheet [data-l="cong"]'), '1'); set($('#sheet [data-l="rate"]'), '300.000');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(harvests().length, before);
});

test('thêm ca làm mới: chưa chọn sẵn việc và lô của ca trước, phải chọn việc mới lưu', async () => {
  const { openShift } = await import('../js/views/shiftForm.js');
  assert.ok(S.shifts.some(s => (s.plotIds || []).includes('t3')), 'ca trước làm ở lô tiêu 3');
  const n = S.shifts.length;
  openShift(null); await tick();
  assert.equal(document.querySelectorAll('#sheet [data-type][aria-pressed="true"]').length, 0, 'không chọn sẵn việc');
  assert.equal($('#sheet [data-plot="t3"]').getAttribute('aria-pressed'), 'false', 'không chọn sẵn lô của ca trước');
  assert.equal($('#sheet [data-plot=""]').getAttribute('aria-pressed'), 'true', 'để là Cả vườn');
  click($('#sheet [data-save]')); await tick(80);
  assert.equal(S.shifts.length, n, 'chưa chọn việc thì chưa lưu');
  click($('#sheet [data-type="co"]'));
  click($('#sheet [data-plot="cf"]'));
  click($('#sheet [data-save]')); await tick(80);
  const s = S.shifts.at(-1);
  assert.deepEqual([S.shifts.length, s.type, s.plotIds], [n + 1, 'co', ['cf']]);
  // Mở từ nút có sẵn việc (VD: Hôm nay "+ Phun") thì vẫn chọn sẵn việc đó
  openShift(null, { type: 'phun' }); await tick();
  assert.equal($('#sheet [data-type="phun"]').getAttribute('aria-pressed'), 'true');
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
