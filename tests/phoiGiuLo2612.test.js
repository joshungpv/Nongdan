// Dùng thử 26/12/2026 mục 1: hộp Phơi xong chọn sẵn lô vừa hái; bấm lại lô đó cho chắc thì vẫn giữ lô,
// không bỏ chọn thành "cả vườn" (trước đây mẻ phơi ghi cho cả vườn, lời lỗ từng lô sai). Có nút Cả vườn riêng.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, set } = env;
after(() => env.close());
const { today } = await import('../js/util.js');
const t = today();
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const pressed = id => $(`#sheet [data-plot="${id}"]`).getAttribute('aria-pressed') === 'true';

test('Phơi xong: bấm lại lô đang chọn sẵn vẫn giữ lô đó, lưu đúng lô', async () => {
  await tick(100);
  await store.save('plots', { id: 'a', name: 'Lô nhà', crop: 'tieu', trees: 560 });
  await store.save('plots', { id: 'b', name: 'Lô suối', crop: 'tieu', trees: 300 });
  await store.save('sales', { id: 'h1', kind: 'thu', date: t, plotIds: ['a'], product: 'Tiêu tươi', qty: 1400, note: '' });
  await tick(5);
  await store.save('sales', { id: 'h2', kind: 'thu', date: t, plotIds: ['b'], product: 'Tiêu tươi', qty: 700, note: '' });
  await tick();
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick();
  assert.ok(pressed('b'), 'chọn sẵn Lô suối vừa hái');
  click($('#sheet [data-plot="b"]')); await tick();
  assert.ok(pressed('b') && !pressed(''), 'bấm lại Lô suối: vẫn chọn, không thành cả vườn');
  assert.equal($('#d-fqty').value, '700', 'số ký tươi vẫn là của Lô suối');
  set($('#d-qty'), '250');
  click($('#sheet [data-save]')); await tick(80);
  const p = S.sales.find(x => x.kind === 'phoi');
  assert.deepEqual(p.plotIds, ['b']);
  assert.deepEqual(env.errors, []);
});

test('Phơi xong: muốn ghi cả vườn thì bấm nút Cả vườn', async () => {
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick();
  click($('#sheet [data-plot=""]')); await tick();
  assert.ok(pressed('') && !pressed('a') && !pressed('b'), 'Cả vườn được chọn, không lô nào chọn');
  click($('#sheet [data-plot="a"]')); await tick();
  assert.ok(pressed('a') && !pressed(''), 'bấm lô thì bỏ Cả vườn');
  click($('#sheet [data-close]'));
  assert.deepEqual(env.errors, []);
});
