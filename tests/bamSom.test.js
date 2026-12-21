// Bấm nút trên thanh đầu ngay lúc vừa mở app, khi máy chủ Nongdan chưa trả lời: phải mở hộp Đăng nhập,
// không được mở nhầm hộp Đồng bộ Google Sheets (thấy trên iPhone ở CI, mạng chậm cũng gặp).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
let slow = true;
const api = (url, o) => /\/api\/info/.test(String(url)) && slow
  ? new Promise(r => setTimeout(() => r(srv.fetch(url, o)), 400))
  : srv.fetch(url, o);
const env = await setup({ api });
const { $, tick, text } = env;
after(() => env.close());

test('bấm nút thanh đầu trước khi máy chủ trả lời thì vẫn mở hộp Đăng nhập', async () => {
  $('#syncTop').click();
  await tick(700);
  const t = text($('#sheet'));
  assert.ok($('#sheet').open, 'có hộp mở');
  assert.match(t, /Đăng nhập/);
  assert.doesNotMatch(t, /Google Sheets/, 'không mở nhầm hộp Đồng bộ Google Sheets');
  slow = false;
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
