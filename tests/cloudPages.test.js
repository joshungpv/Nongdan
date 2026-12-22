// Trên GitHub Pages không có máy chủ Nongdan: app chạy như bản 1.x, không hiện gì về tài khoản.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { $, tick, view, go, text } = env;
const cloud = await import('../js/cloud.js');
after(() => env.close());

test('không có máy chủ: không có tài khoản, nút Đồng bộ mở Google Sheets như cũ', async () => {
  await tick(100);
  assert.equal(cloud.getStatus().server, false);
  await go('#hom-nay');
  assert.doesNotMatch(view(), /tài khoản/i);
  await go('#cai-dat');
  assert.doesNotMatch(view(), /Tài khoản|Đăng nhập/);
  assert.match(view(), /Nongdan không có máy chủ riêng nên không nhận bản nào/);
  $('#syncTop').click(); await tick(80);
  assert.match(text($('#sheet')), /Google Sheets/);
  assert.equal(cloud.loggedIn(), false);
  $('#sheet').close();
  await go('#du-lieu');
  assert.doesNotMatch(view(), /Tài khoản Nongdan/);
  assert.match(view(), /Bản trên GitHub Pages không có máy chủ riêng/);
  assert.match(view(), /trang góp ý của Nongdan trên GitHub/);
  assert.deepEqual(env.errors, []);
});
