// Tài khoản Nongdan trong Cài đặt (bản 2.0.0): đổi mật khẩu, máy đang đăng nhập, tải dữ liệu và ảnh,
// xoá tài khoản; trang Dữ liệu của bạn nói ai giữ dữ liệu, ở đâu, giữ bao lâu (Nghị định 356/2025).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { w, S, store, tick, $, text, view, go, set } = env;
const cloud = await import('../js/cloud.js');
const { call } = await import('../js/cloudApi.js');
const backup = await import('../js/backup.js');
after(() => env.close());

const body = () => $('#sheet .sh-body');
const sheetText = () => text($('#sheet'));
const toastText = () => $('#toast').textContent;
const man = async what => { await go('#cai-dat'); $(`#view [data-accman="${what}"]`).click(); await tick(120); };
// Bắt file app tải về
const files = [];
w.URL.createObjectURL = globalThis.URL.createObjectURL = b => { files.push({ blob: b }); return 'blob:x'; };
w.HTMLAnchorElement.prototype.click = function () { if (this.download) files.at(-1).name = this.download; };

test('đã đăng nhập: Cài đặt có đủ nút quản lý tài khoản', async () => {
  await tick(100);
  await store.save('plots', { id: 'p1', name: 'Lô tiêu 1', crop: 'tieu', trees: 100 });
  const r = await call('POST', 'auth/signup', { body: { name: 'Chị Lan', phone: '0987654321', password: 'matkhau123', consent: true, consentVer: 1 } });
  await cloud.begin(r.token, r.user, 'upload');
  await go('#cai-dat');
  for (const t of ['Đổi mật khẩu', 'Máy đang đăng nhập', 'Tải dữ liệu tài khoản', 'Tải ảnh (.zip)', 'Xoá tài khoản']) assert.match(view(), new RegExp(t.replace(/[().]/g, '\\$&')));
  assert.match(text($('#view .acc-head')), /Chị Lan\s*0987654321/, 'tên và số điện thoại ở đầu thẻ');
});

test('đổi mật khẩu: sai mật khẩu cũ thì báo, đúng thì đổi', async () => {
  await man('pass');
  set(body().querySelector('#am-old'), 'saisai123');
  set(body().querySelector('#am-new'), 'matkhaumoi456');
  body().querySelector('[data-go]').click(); await tick(80);
  assert.match(toastText(), /Mật khẩu cũ không đúng/);
  set(body().querySelector('#am-old'), 'matkhau123');
  body().querySelector('[data-go]').click(); await tick(80);
  assert.match(toastText(), /Đã đổi mật khẩu/);
  assert.equal(srv.users.get('0987654321').pass, 'matkhaumoi456');
  assert.equal($('#sheet').open, false);
});

test('máy đang đăng nhập: thấy máy lạ, đăng xuất được máy đó', async () => {
  await call('POST', 'auth/login', { body: { phone: '0987654321', password: 'matkhaumoi456' } });
  await man('sessions');
  assert.match(sheetText(), /Android · Chrome.*Máy này/);
  assert.match(sheetText(), /iPhone · Safari/);
  body().querySelector('[data-sid]').click(); await tick(150);
  assert.match(toastText(), /Đã đăng xuất máy đó/);
  assert.doesNotMatch(sheetText(), /iPhone · Safari/);
  assert.equal([...srv.tokens.values()].length, 1);
  $('#sheet').close();
});

test('tải dữ liệu và ảnh của tài khoản; file dữ liệu mở lại được bằng app', async () => {
  await man('export');
  await tick(80);
  const f = files.at(-1);
  assert.match(f.name, /^nongdan-tai-khoan-\d{4}-\d\d-\d\d\.json$/);
  const o = JSON.parse(await f.blob.text());
  assert.equal(o.app, 'nongdan');
  assert.equal(o.stores.plots[0].name, 'Lô tiêu 1');
  await man('photos');
  await tick(80);
  assert.match(files.at(-1).name, /^nongdan-anh-\d{4}-\d\d-\d\d\.zip$/);
  env.exported = o;
});

test('trang Dữ liệu của bạn: ai giữ, ở đâu, giữ bao lâu, cách xoá tài khoản', async () => {
  await go('#du-lieu');
  const v = view();
  assert.match(v, /Tài khoản Nongdan.*Đang đăng nhập/);
  assert.match(v, /máy chủ Nongdan do Zalo 0900000000 giữ\. Người đó xem được dữ liệu trên máy chủ/);
  assert.match(v, /đặt ở Hà Nội/);
  assert.match(v, /bản sao lưu tự xoá sau 14 ngày/);
  assert.match(v, /Hỏi hay góp ý về dữ liệu: Zalo 0900000000/);
  assert.match(v, /Tải dữ liệu tài khoản, xoá tài khoản/);
  assert.match(v, /nơi để app \(máy chủ Nongdan\)/);
});

test('xoá tài khoản: cần gõ XOA, mật khẩu, hỏi lại; mặc định giữ sổ trên máy', async () => {
  await man('delete');
  assert.match(sheetText(), /tối đa 14 ngày/);
  set(body().querySelector('#am-pass'), 'matkhaumoi456');
  body().querySelector('[data-del]').click(); await tick(80);
  assert.match(toastText(), /Gõ chữ XOA/);
  set(body().querySelector('#am-xoa'), 'xoa');
  body().querySelector('[data-del]').click(); await tick(80);
  assert.ok($('#ask').open);
  assert.match(text($('#ask')), /Sổ vườn chỉ còn trên máy này/);
  $('#ask [data-a="1"]').click(); await tick(200);
  assert.equal(srv.deleted, true);
  assert.equal(cloud.loggedIn(), false);
  assert.match(toastText(), /Đã xoá tài khoản\. Bản sao lưu của máy chủ tự xoá sau 14 ngày/);
  assert.ok(S.plots.some(p => p.name === 'Lô tiêu 1'), 'sổ trên máy vẫn còn');
  await go('#du-lieu');
  assert.match(view(), /Tài khoản Nongdan.*Chưa đăng nhập/);
});

test('file tải từ tài khoản mở lại được vào máy trống', async () => {
  await store.remove('plots', 'p1');
  assert.equal(S.plots.length, 0);
  await backup.restore(env.exported);
  await tick(100);
  assert.equal(S.plots[0].name, 'Lô tiêu 1');
  assert.deepEqual(env.errors, []);
});
