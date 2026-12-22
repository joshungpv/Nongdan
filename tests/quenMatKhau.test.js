// Dùng thử 22/12/2026 (vai có tài khoản): máy có sổ riêng, quên mật khẩu, dùng mã khôi phục đặt mật khẩu mới,
// app hỏi Gộp hay Bỏ sổ trên máy, bấm "Không đăng nhập". Máy chủ đã đổi mật khẩu và mã khôi phục từ lúc bấm Đặt mật khẩu mới,
// nên app phải nói mật khẩu mới đã dùng được và cho xem mã khôi phục mới. Trước đây chỉ báo "Chưa đăng nhập", mã mới mất luôn.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { store, tick, $, text, go, set } = env;
const cloud = await import('../js/cloud.js');
after(() => env.close());
const body = () => $('#sheet .sh-body');

test('quên mật khẩu, đặt mật khẩu mới rồi chọn Không đăng nhập: vẫn thấy mã khôi phục mới', async () => {
  await tick(100);
  // Tài khoản đã có sổ trên máy chủ
  await store.save('plots', { id: 'nha', name: 'Lô trước nhà', crop: 'tieu', trees: 600 });
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  body().querySelector('[data-new]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), '0987000222');
  set(body().querySelector('#ac-pass'), 'matkhau-cu-1');
  body().querySelector('#ac-ok').checked = true;
  body().querySelector('[data-make]').click(); await tick(300);
  body().querySelector('[data-done]').click(); await tick(100);
  // Máy này đăng xuất, giữ sổ, ghi thêm lô riêng
  await cloud.logout({ remote: false, wipe: false }); await tick(100);
  await store.save('plots', { id: 'suoi', name: 'Rẫy dưới suối', crop: 'tieu', trees: 380 });

  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  body().querySelector('[data-lost]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), '0987000222');
  set(body().querySelector('#ac-code'), 'ABCD-EFGH-JKMN');
  set(body().querySelector('#ac-pass'), 'matkhau-moi-2');
  body().querySelector('[data-go]').click(); await tick(300);
  assert.match(text($('#ask')), /Tài khoản này đã có sổ vườn, máy này cũng có sổ/);
  $('#ask [data-a="0"]').click(); await tick(300); // Không đăng nhập

  assert.equal(cloud.loggedIn(), false);
  const sh = text($('#sheet'));
  assert.match(sh, /Mật khẩu mới đã dùng được/);
  assert.match(sh, /Máy này chưa đăng nhập, sổ trên máy giữ nguyên/);
  assert.match(sh, /Mã khôi phục cũ không dùng được nữa/);
  assert.equal(body().querySelector('[data-code]').textContent, 'MOI2-KHOI-PHUC', 'mã mới hiện ra');
  body().querySelector('[data-done]').click(); await tick(100);
  assert.deepEqual(env.S.plots.map(p => p.name).sort(), ['Lô trước nhà', 'Rẫy dưới suối'], 'sổ trên máy giữ nguyên');
  assert.equal(srv.users.get('0987000222').pass, 'matkhau-moi-2');
});
