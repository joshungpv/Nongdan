// Dùng thử lượt 3 (22/12/2026, vườn sầu riêng 2 lô, không tài khoản): gõ số phuy xong bấm Lưu một lần là lưu,
// mẫu kế hoạch sầu riêng dời theo đợt hoa trong Lịch, ước tính công thức đổi ngay khi gõ,
// thẻ làm tiếp gọi là cây cho vườn sầu riêng, Chi phí từng món làm tròn tới nghìn.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, $, tick, go } = env;
after(() => env.close());
const today = new Date().toISOString().slice(0, 10);
const body = () => $('#sheet .sh-body');
const fire = (el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));

test('gõ số phuy rồi bấm Lưu: lưu ngay lần bấm đầu, vật tư tính theo số phuy', async () => {
  await tick(100);
  await store.save('plots', { id: 'l1', name: 'Lô 1', crop: 'sau_rieng', trees: 120 });
  await store.save('items', { id: 'cb', name: 'Canxi-Bo', kind: 'thuoc', unit: 'chai', price: 90000 });
  await store.save('recipes', { id: 'rc', name: 'Phun dưỡng trái', task: 'phun', unit: 'phuy 200 lít', lines: [{ itemId: 'cb', qty: 0.5 }], note: '' });
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(null, { type: 'phun' }); await tick();
  const sel = body().querySelector('[data-k="recipeId"]');
  sel.value = 'rc'; fire(sel, 'input'); fire(sel, 'change'); await tick();
  assert.match(body().querySelector('#tanks-l').textContent, /Số phuy 200 lít/);
  const tanks = body().querySelector('[data-k="tanks"]');
  const saveBtn = body().querySelector('[data-save]');
  tanks.value = '6'; fire(tanks, 'input');
  assert.equal(body().querySelector('[data-m="qty"]').value, '3', 'gõ tới đâu vật tư đổi tới đó');
  fire(tanks, 'change'); await tick();
  assert.ok(saveBtn.isConnected, 'rời ô số phuy không vẽ lại cả form, nút Lưu vẫn là nút người dùng đang bấm');
  assert.equal(tanks, body().querySelector('[data-k="tanks"]'));
  const n = S.shifts.length;
  saveBtn.click(); await tick(50);
  // Kho chưa nhập Canxi-Bo: app hỏi "Vẫn lưu?" như thường lệ
  if (/Vẫn lưu/.test($('#ask')?.textContent || '')) { $('#ask [data-a="1"]').click(); await tick(200); }
  assert.equal(S.shifts.length, n + 1, 'một lần bấm là lưu');
  const sh = S.shifts.at(-1);
  assert.deepEqual(sh.materials.map(l => [l.itemId, +l.qty]), [['cb', 3]]);
});

test('công thức: ước tính tiền mỗi phuy đổi ngay khi gõ lượng', async () => {
  const { openRecipe } = await import('../js/views/recipes.js');
  openRecipe(); await tick();
  const unit = body().querySelector('[data-k="unit"]');
  unit.value = 'phuy 200 lít'; fire(unit, 'input');
  const item = body().querySelector('[data-f="itemId"]');
  item.value = 'cb'; fire(item, 'input');
  const qty = body().querySelector('[data-f="qty"]');
  qty.value = '2'; fire(qty, 'input');
  assert.match(body().querySelector('#rc-cost').textContent, /Ước tính mỗi phuy 200 lít: 180\.000 đ/);
  assert.match(body().querySelector('#rc-unit').textContent, /Thành phần cho mỗi phuy 200 lít/);
  $('#sheet [data-close]').click(); await tick();
});

test('mẫu kế hoạch sầu riêng: ngày thu khớp đợt hoa trong Lịch', async () => {
  const { templateDates } = await import('../js/planTemplates.js');
  const flo = { id: 'f', plotId: 'l1', date: '2026-12-10', days: 105 };
  const { list, flower } = templateDates('sau_rieng', 2027, [flo]);
  assert.equal(flower.harvest, '2027-03-25');
  assert.equal(list.find(x => x.type === 'thu').date, '2027-03-25');
  const order = list.map(x => x.date);
  assert.deepEqual(order, [...order].sort(), 'thứ tự việc giữ nguyên');
  // Không có đợt hoa, hoặc đợt hoa thu năm khác: giữ mẫu như cũ
  assert.equal(templateDates('sau_rieng', 2027, []).list.find(x => x.type === 'thu').date, '2027-05-25');
  assert.equal(templateDates('sau_rieng', 2028, [flo]).flower, null);
  // Cây khác không dời
  assert.equal(templateDates('tieu', 2027, [flo]).flower, null);
  await store.save('flowers', flo);
  const { openTemplate } = await import('../js/views/plan.js');
  openTemplate(); await tick();
  const y = body().querySelector('[data-year="2027"]');
  if (y) { y.click(); await tick(); }
  const crop = body().querySelector('[data-crop="sau_rieng"]');
  crop.click(); await tick();
  if (body().querySelector('[data-year="2027"]')) { body().querySelector('[data-year="2027"]').click(); await tick(); }
  assert.match(body().textContent, /Ngày đã dời theo đợt hoa 10\/12\/2026 của Lô 1: thu dự kiến 25\/03\/2027/);
  $('#sheet [data-close]').click(); await tick();
});

test('thẻ làm tiếp vườn sầu riêng gọi là cây, không gọi là trụ', async () => {
  const { setupCard } = await import('../js/views/setupCard.js');
  const html = setupCard();
  assert.match(html, /số cây mỗi hàng của lô để chạm từng cây/);
  assert.match(html, /giao việc theo cây/);
  assert.doesNotMatch(html, /mỗi hàng.*trụ/);
});

test('Theo tiền đã chi: tiền từng món làm tròn tới nghìn', async () => {
  // Mua chịu 3 món rồi trả nợ đại lý 5 tr: tiền trả chia theo giá từng món ra số lẻ
  await store.save('items', { id: 'ph', name: 'Phân NPK', kind: 'phan', unit: 'bao' });
  await store.save('items', { id: 'al', name: 'Aliette', kind: 'thuoc', unit: 'gói' });
  await store.save('dealers', { id: 'dl', name: 'Đại lý Hai' });
  await store.save('purchases', { id: 'pu', date: today, dealerId: 'dl', paid: 0 });
  await store.save('moves', { id: 'm1', kind: 'buy', purchaseId: 'pu', date: today, itemId: 'ph', qty: 10, price: 7000000 });
  await store.save('moves', { id: 'm2', kind: 'buy', purchaseId: 'pu', date: today, itemId: 'al', qty: 12, price: 2280000 });
  await store.save('moves', { id: 'm3', kind: 'buy', purchaseId: 'pu', date: today, itemId: 'cb', qty: 6, price: 1670000 });
  await store.save('dealerPays', { id: 'tr', dealerId: 'dl', date: today, amount: 5000000 });
  const c = store.costs(today, today, 'cash');
  assert.ok(Object.values(c.items).some(v => Math.round(v) % 1000), 'số gốc có lẻ đồng');
  await go('#chi-phi');
  const btn = w.document.querySelector('#view [data-b="cash"]');
  btn.click(); await tick(100);
  const card = [...w.document.querySelectorAll('#view article')].find(a => /Tốn nhiều nhất/.test(a.textContent));
  const vals = [...card.textContent.matchAll(/([\d.]+) đ/g)].map(m => +m[1].replace(/\./g, ''));
  assert.ok(vals.length >= 3);
  for (const v of vals) assert.equal(v % 1000, 0, `${v} đ chưa tròn nghìn`);
});
