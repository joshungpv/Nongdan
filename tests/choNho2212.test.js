// Dùng thử hai vai 22/12/2026, vai không đăng nhập: các chỗ nhỏ #2 tới #8.
// Một người làm thì chọn sẵn, Phơi xong bấm lô như Thu hoạch, số chi phí Cả vườn ghi đủ, ẩn "Tiêu tươi 0 đ",
// thẻ làm tiếp gợi ý Đo vị trí lô, ghi rõ chữ "lời" đầu màn là tiền đã bán, ghi chú phơi xếp lô theo thứ tự lô.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, view, set, text } = env;
after(() => env.close());
const { today, addDays } = await import('../js/util.js');
const t = today();
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const pressed = id => $(`#sheet [data-plot="${id}"]`).getAttribute('aria-pressed') === 'true';

test('vườn mới có sơ đồ: thẻ làm tiếp gợi ý Đo vị trí lô (không bắt buộc), đo rồi thì gạch', async () => {
  await tick(100);
  await store.save('plots', { id: 'a', name: 'Lô trước nhà', crop: 'tieu', trees: 600, rows: 20, cols: 30 });
  await store.save('plots', { id: 'b', name: 'Rẫy dưới suối', crop: 'tieu', trees: 380 });
  await go('#hom-nay');
  assert.match(view(), /Đo vị trí lô \(không bắt buộc\)/);
  assert.match(view(), /Đứng ở 3 trụ của lô/);
  assert.match(view(), /còn 5 bước/, 'bước không bắt buộc không tính vào số bước còn lại');
  const { setPoint, clearGeo } = await import('../js/plotGeo.js');
  await setPoint(S.plots.find(p => p.id === 'a'), 'a', { lat: 12.1, lon: 108.1, acc: 5, n: 10 });
  await go('#hom-nay');
  assert.doesNotMatch(view(), /Đứng ở 3 trụ của lô/, 'đo rồi thì gạch, không nhắc nữa');
  await clearGeo('a');
});

test('vườn chỉ có một người làm: bấm Thêm người làm thì chọn sẵn người đó', async () => {
  await store.save('workers', { id: 'w1', name: 'Anh Hai', phone: '', rate: 300000, rateKg: '' });
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(); await tick();
  click($('#sheet [data-add-l]')); await tick();
  const sel = $('#sheet [data-l="workerId"]');
  assert.equal(sel.value, 'w1', 'chọn sẵn Anh Hai, không để "Chọn người…"');
  assert.match($('#sheet [data-l="rate"]').value, /^300[.]?000$/, 'điền luôn giá công');
  click($('#sheet [data-add-l]')); await tick();
  assert.equal($$('#sheet [data-l="workerId"]')[1].value, '', 'dòng thứ hai để trống vì Anh Hai đã có trong ca');
  $('#sheet').close();
});

test('Phơi xong: bấm lô khác là đổi lô như Thu hoạch; phơi chung thì bấm Chọn thêm lô; ghi lô theo thứ tự lô', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 165) });
  await store.save('sales', { id: 'h1', kind: 'thu', date: t, seasonId: 'v', plotIds: ['a'], product: 'Tiêu tươi', qty: 1200, note: '' });
  await tick(5);
  await store.save('sales', { id: 'h2', kind: 'thu', date: t, seasonId: 'v', plotIds: ['b'], product: 'Tiêu tươi', qty: 600, note: '' });
  await tick();
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick();
  assert.ok(pressed('b') && !pressed('a'), 'chọn sẵn lô vừa hái');
  click($('#sheet [data-plot="a"]')); await tick();
  assert.ok(pressed('a') && !pressed('b'), 'bấm lô khác là đổi lô, lô cũ không còn chọn');
  click($('#sheet [data-multi]')); await tick();
  click($('#sheet [data-plot="b"]')); await tick();
  assert.ok(pressed('a') && pressed('b'), 'Chọn thêm lô thì chọn được cả hai');
  assert.equal($('#d-fqty').value, '1.800');
  set($('#d-qty'), '640');
  click($('#sheet [data-save]')); await tick(80);
  const p = S.sales.find(x => x.kind === 'phoi');
  assert.deepEqual(p.plotIds, ['a', 'b'], 'lô theo thứ tự lô (Lô trước nhà trước), không theo thứ tự bấm');
});

test('Thu hoạch & bán: số Cả vườn ghi đủ, chữ "lời" đầu màn là tiền đã bán, không có dòng "Tiêu tươi 0 đ"', async () => {
  await store.save('shifts', { id: 'ca1', date: t, type: 'phun', plotIds: [], weather: '', materials: [], labor: [], other: 2450000, otherNote: '', note: '', photoIds: [] });
  await store.save('sales', { id: 'b1', kind: 'ban', date: t, seasonId: 'v', product: 'Tiêu khô', qty: 500, price: 150000, buyer: 'Thương lái Năm', received: 75000000 });
  await go('#thu-hoach');
  const v = view();
  assert.match(v, /Chi phí Cả vườn \(2\.450\.000 đ\)/, 'không làm tròn thành 2,5 tr');
  assert.match(v, /Tiền đã bán trừ chi phí, chưa tính hàng còn trong nhà/);
  const fresh = $$('#view .card li').find(li => /^Tiêu tươi/.test(text(li)));
  assert.ok(fresh, 'vẫn có dòng Tiêu tươi trong Sản lượng');
  assert.doesNotMatch(text(fresh), /0 đ|bán 0 kg/, 'phơi hết rồi thì không ghi bán 0 kg, 0 đ');
  assert.deepEqual(env.errors, []);
});
