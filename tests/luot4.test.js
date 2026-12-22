// Dùng thử lượt 4 (22/12/2026, bản mới, có và không đăng nhập): hỏi đăng xuất có nút không làm gì thật sự,
// yêu cầu nhỏ lên máy chủ vẫn đi khi app bị ẩn, chữ hộp tạo tài khoản, nút cuối hộp kế hoạch mẫu ngắn lại, màn 320 px.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './env.js';

const env = await setup();
const { w, $, tick } = env;
after(() => env.close());

test('hộp hỏi nhiều lựa chọn: nút đầu là không làm gì, Esc cũng là không làm gì', async () => {
  const { choose } = await import('../js/ui.js');
  const opts = [{ label: 'Không đăng xuất' }, { label: 'Đăng xuất, giữ sổ trên máy', kind: 'pri' }, { label: 'Đăng xuất và xoá sổ trên máy', kind: 'danger' }];
  let p = choose('Đăng xuất trên máy này?', opts); await tick();
  assert.deepEqual([...$('#ask').querySelectorAll('button')].map(b => b.textContent), opts.map(o => o.label));
  assert.ok(![...$('#ask').querySelectorAll('button')].some(b => b.textContent === 'Thôi'), 'không còn nút Thôi mà bấm vẫn đăng xuất');
  $('#ask [data-a="0"]').click(); assert.equal(await p, 0);
  p = choose('Đăng xuất trên máy này?', opts); await tick();
  $('#ask [data-a="2"]').click(); assert.equal(await p, 2);
  p = choose('Đăng xuất trên máy này?', opts); await tick();
  $('#ask').dispatchEvent(new w.Event('cancel')); assert.equal(await p, -1);
  if ($('#ask').open) $('#ask').close();
});

test('đăng xuất và gộp sổ khi đăng nhập không còn dùng nút Thôi để làm việc', () => {
  const src = fs.readFileSync(new URL('../js/views/account.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Chọn Thôi để bỏ sổ/);
  assert.match(src, /'Không đăng xuất'/);
  assert.match(src, /'Không đăng nhập'/);
});

test('yêu cầu nhỏ lên máy chủ có keepalive, ảnh lớn thì không', async () => {
  const seen = [];
  const old = globalThis.fetch;
  globalThis.fetch = async (u, o) => { seen.push(o.keepalive); return { ok: true, json: async () => ({}) }; };
  try {
    const { call } = await import('../js/cloudApi.js');
    await call('POST', 'sync/push', { body: { a: 1 } });
    await call('PUT', 'photos/x', { raw: new w.Blob(['x']) });
  } finally { globalThis.fetch = old; }
  assert.deepEqual(seen, [true, false]);
});

test('máy bị đăng xuất vì đổi mật khẩu ở máy khác: có câu giải thích', async () => {
  const cloud = await import('../js/cloud.js');
  assert.match(cloud.OUT_WHY, /mật khẩu vừa đổi ở máy khác/);
  assert.match(cloud.OUT_WHY, /sổ trên máy vẫn còn/);
});

test('hộp tạo tài khoản: "Bạn xoá lúc nào cũng được"', async () => {
  const { consentBox } = await import('../js/views/account.js');
  const h = consentBox({ dataLocation: 'Đắk Lắk', dataContact: 'HTX' });
  assert.match(h, /Bạn xoá lúc nào cũng được\./);
  assert.doesNotMatch(h, /Xoá được lúc nào cũng được/);
});

test('màn 320 px: chữ nút việc nhanh và thanh dưới giữ một dòng; nút hộp kế hoạch mẫu ngắn', () => {
  const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  assert.match(css, /@media\(max-width:359px\)\{\.q\{[^}]*font-size:13\.5px[^}]*\}\.bottom a,\.bottom button\{[^}]*white-space:nowrap/);
  const plan = fs.readFileSync(new URL('../js/views/plan.js', import.meta.url), 'utf8');
  assert.match(plan, />Thêm \$\{list\.length\} việc<\/button>/);
});
