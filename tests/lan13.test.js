// Sửa sau lần dùng thử 13 trên v31 (vườn tiêu): bấm Lưu ca làm ngay sau khi gõ số lượng thì lưu luôn,
// tiền mỗi trụ ghi đủ số, dòng vật tư có khoảng trắng trước số tiền.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, go, set, fire } = env;
after(() => env.close());
const { today, addDays } = await import('../js/util.js');
const { openShift } = await import('../js/views/shiftForm.js');
const t = today();

test('gõ số lượng rồi bấm Lưu ca làm: form không vẽ lại khi rời ô, lần bấm đầu là lưu', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô đồi', crop: 'tieu', trees: 800 });
  await store.save('items', { id: 'npk', name: 'NPK', kind: 'phan', unit: 'kg', min: '' });
  await store.save('moves', { id: 'm0', itemId: 'npk', date: addDays(t, -5), qty: 200, price: 3600000, kind: 'open' });
  openShift(null, { type: 'bon' }); await tick();
  $('#sheet [data-add-m]').click(); await tick();
  set($('#sheet [data-m="itemId"]'), 'npk'); await tick();
  const save = $('#sheet [data-save]');
  const qty = $('#sheet [data-m="qty"]');
  qty.value = '30'; fire(qty, 'input'); fire(qty, 'change'); await tick();
  assert.equal($('#sheet [data-save]'), save, 'nút Lưu vẫn là nút cũ, không bị thay giữa lúc bấm');
  assert.equal($('#sheet [data-m="qty"]'), qty, 'ô số lượng không bị vẽ lại');
  save.click(); await tick(40);
  assert.equal(S.shifts.length, 1, 'bấm một lần là lưu');
  assert.equal(S.shifts[0].materials[0].qty, 30);
  assert.ok(!$('#sheet').open);
});

test('dòng vật tư có khoảng trắng trước số tiền', async () => {
  openShift(S.shifts[0]); await tick();
  const u = $('#sheet .line .u');
  assert.match(u.innerHTML, /·&nbsp;<span data-cost/, 'khoảng trắng không mất khi dòng là flex');
  assert.match(u.textContent, /kg ·\u00a0540\.000 đ/);
  $('#sheet').close();
});

test('màn Chi phí: tiền mỗi trụ dưới 100.000 đ ghi đủ số', async () => {
  await store.saveShift({ id: 's2', date: t, type: 'khac', plotIds: ['p1'], weather: '', materials: [], labor: [], other: 820000, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await go('#chi-phi');
  const v = env.view();
  assert.ok(v.includes('1.700 đ/trụ'), '540.000 + 820.000 = 1.360.000 đ cho 800 trụ: ' + v.slice(0, 400));
  assert.ok(!v.includes('2k/trụ'));
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
