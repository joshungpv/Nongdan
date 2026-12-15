// Lỗi trên iPhone 14 Pro (Safari): ô Tháng tràn sang ô Lô và hiện "December 2026".
// Ô Tháng giờ là danh sách "Tháng 12/2026"; ô ngày, giờ không còn rộng hơn cột.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, view, go } = env;
after(() => env.close());
const { today, monthLabel } = await import('../js/util.js');

test('Nhật ký: chọn tháng bằng danh sách tiếng Việt, mặc định tháng này', async () => {
  await store.save('shifts', { type: 'tuoi', date: '2025-03-10', plotIds: [], labor: [], materials: [], note: 'tưới tháng ba' });
  await go('#nhat-ky');
  const sel = $('#f-month');
  assert.equal(sel.tagName, 'SELECT', 'không còn ô tháng của trình duyệt');
  const now = today().slice(0, 7);
  assert.equal(sel.value, now);
  const labels = $$('#f-month option').map(o => o.textContent);
  assert.equal(labels[0], 'Mọi tháng');
  assert.ok(labels.includes(monthLabel(now + '-01')), 'có tháng này');
  assert.ok(labels.includes('Tháng 3/2025'), 'có tháng đã ghi ca');
  assert.ok(labels.length >= 13, 'đủ 12 tháng gần đây');
  assert.ok(!labels.some(l => /[A-Za-z]{3,}/.test(l.replace('Mọi', ''))), 'không có chữ tiếng Anh');
  // Chọn tháng ba năm ngoái thì thấy ca đó
  sel.value = '2025-03';
  sel.dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick();
  assert.ok(view().includes('tưới tháng ba'));
  assert.equal($('#f-month').value, '2025-03');
  // Mọi tháng
  $('#f-month').value = '';
  $('#f-month').dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick();
  assert.ok(view().includes('tưới tháng ba') && !view().includes('Tháng 3/2025:'));
  assert.ok(S.shifts.length >= 1);
});

test('ô ngày, giờ không rộng hơn cột trên Safari iPhone', () => {
  const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  const base = css.match(/^input,select,textarea\{[^}]*\}/m)[0];
  assert.ok(base.includes('min-width:0') && base.includes('max-width:100%'), 'ô nhập co theo cột');
  assert.match(css, /input\[type=date\],input\[type=month\],input\[type=time\][^{]*\{[^}]*-webkit-appearance:none[^}]*height:44px/);
  assert.match(css, /::-webkit-date-and-time-value\{[^}]*text-align:left/);
  assert.match(css, /\.g2>\*\{min-width:0\}/);
});
