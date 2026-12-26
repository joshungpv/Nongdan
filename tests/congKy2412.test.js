// Thử lại bản mới 24/12/2026: đổi "ký" sang "công" trên trình duyệt thật mang giá mỗi ký (2.000 đ) sang làm giá công,
// vì trình duyệt báo input trước change. Người chưa có giá công thì ô giá phải để trống, lưu thì hỏi.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, $$, set } = env;
after(() => env.close());
const { openShift } = await import('../js/views/shiftForm.js');
const row = i => $$('#sheet [data-l="workerId"]')[i].closest('[data-i]');

test('đổi ký sang công (input rồi change như trình duyệt): không mang giá ký sang làm giá công, đổi lại thì có giá ký', async () => {
  await store.save('plots', { id: 'cp', name: 'Cà phê nhà', crop: 'ca_phe', trees: 1100 });
  await store.save('workers', { id: 'tung', name: 'Anh Tùng', phone: '', rate: '', rateKg: 2000 });
  openShift(null, { type: 'thu', plotIds: ['cp'] }); await tick();
  $('#sheet [data-add-l]').click(); await tick();
  set(row(0).querySelector('[data-l="workerId"]'), 'tung'); await tick();
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '2.000');
  set(row(0).querySelector('[data-l="by"]'), 'cong'); await tick();
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '', 'chưa có giá công thì để trống, không lấy 2.000 đ');
  set(row(0).querySelector('[data-l="by"]'), 'kg'); await tick();
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '2.000', 'đổi lại ký thì có giá ký');
  // Giá tự gõ vẫn giữ khi đổi kiểu
  set(row(0).querySelector('[data-l="rate"]'), '2.500');
  set(row(0).querySelector('[data-l="by"]'), 'cong'); await tick();
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '2.500', 'giá tự gõ không mất');
  $('#sheet').close(); await tick();
});
