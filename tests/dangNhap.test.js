// Phần đăng nhập sắp xếp lại (2.1.0): nút tài khoản trên thanh đầu, màn chào đưa Đăng nhập lên trên,
// hộp đăng nhập là form (Enter là gửi, có nút xem mật khẩu), Cài đặt có danh sách việc của tài khoản.
// Hai lỗi cũ: đã đăng nhập mà màn chào vẫn mời đăng nhập; đóng hộp mã khôi phục bằng ✕ thì không đăng nhập tiếp.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { $, $$, tick, text, view, go, set } = env;
const cloud = await import('../js/cloud.js');
after(() => env.close());

const body = () => $('#sheet .sh-body');
const sheetText = () => text($('#sheet'));
const top = () => $('#syncTop');

test('màn chào: Đăng nhập nằm ngay dưới hai nút chính, cách khác gom vào mục gập', async () => {
  await tick(100);
  await go('#hom-nay');
  const html = $('#view').innerHTML;
  assert.match(view(), /Dùng trên nhiều máy\?/);
  assert.ok(html.indexOf('data-acc') > html.indexOf('data-sample'), 'sau hai nút chính');
  assert.ok(html.indexOf('data-acc') < html.indexOf('data-restore'), 'trước các cách khác');
  const more = $('#view details.more-ways');
  assert.ok(more && !more.open, 'Google Sheets, file sao lưu, Excel nằm trong mục gập');
  assert.ok(more.querySelector('[data-restore]') && more.querySelector('#welcomeFile') && more.querySelector('a[href="#nhap-file"]'));
});

test('thanh đầu: chưa đăng nhập thì nút ghi Đăng nhập', async () => {
  assert.match(text(top()), /Đăng nhập/);
  assert.equal(top().getAttribute('aria-label'), 'Đăng nhập tài khoản Nongdan');
  assert.ok(top().classList.contains('account'));
});

test('hộp đăng nhập: một nút chính, Quên mật khẩu cạnh ô mật khẩu, không lẫn Google Sheets, xem được mật khẩu', async () => {
  top().click(); await tick(80);
  const f = body().querySelector('form.auth');
  assert.ok(f, 'là một form');
  assert.equal(f.querySelectorAll('button[type=submit]').length, 1);
  assert.equal(f.querySelector('button[type=submit]').hasAttribute('data-login'), true);
  assert.ok(f.querySelector('label.pw [data-lost]'), 'Quên mật khẩu nằm ở nhãn ô mật khẩu');
  assert.doesNotMatch(sheetText(), /Google Sheets/);
  assert.match(sheetText(), /Chưa có tài khoản\? Tạo tài khoản/);
  const pass = body().querySelector('#ac-pass'), eye = body().querySelector('[data-eye]');
  assert.equal(pass.type, 'password');
  eye.click(); assert.equal(pass.type, 'text'); assert.equal(eye.getAttribute('aria-pressed'), 'true');
  eye.click(); assert.equal(pass.type, 'password');
  $('#sheet').close();
});

test('Cài đặt chưa đăng nhập: nút Đăng nhập và đường tắt Tạo tài khoản', async () => {
  await go('#cai-dat');
  assert.ok($('#view .acc-card [data-acc]'));
  $('#view [data-accnew]').click(); await tick(120);
  assert.match(sheetText(), /Tạo tài khoản/);
  assert.match(sheetText(), /Đã có tài khoản\? Đăng nhập/);
  $('#sheet').close();
});

test('tạo tài khoản: đồng ý gọn, ô đánh dấu sát nút; đóng mã khôi phục bằng ✕ vẫn đăng nhập', async () => {
  await go('#hom-nay');
  top().click(); await tick(80);
  body().querySelector('[data-new]').click(); await tick(80);
  const f = body().querySelector('form.auth');
  const det = f.querySelector('.consent details');
  assert.ok(det && !det.open, 'chi tiết lưu gì, giữ bao lâu gập lại');
  assert.match(text(det), /Giữ bao lâu/);
  assert.equal(f.querySelector('.consent > label.check #ac-ok')?.checked, false, 'ô đồng ý ngoài phần gập, không đánh sẵn');
  assert.match(sheetText(), /ít nhất 8 ký tự/);
  set(f.querySelector('#ac-phone'), '0911222333');
  set(f.querySelector('#ac-pass'), 'matkhau123');
  set(f.querySelector('#ac-name'), 'Anh Ba');
  f.querySelector('#ac-ok').checked = true;
  f.requestSubmit(); await tick(120);
  assert.match(sheetText(), /ABCD-EFGH-JKMN/);
  $('#sheet [data-close]').click(); await tick(400);
  assert.ok(cloud.loggedIn(), 'đóng bằng ✕ vẫn đăng nhập');
});

test('đã đăng nhập: màn chào không còn mời đăng nhập, thanh đầu là vòng tròn chữ cái', async () => {
  await go('#hom-nay'); await tick(80);
  assert.doesNotMatch(view(), /Đã có tài khoản Nongdan\?/);
  assert.ok(!$('#view [data-acc]'), 'không còn nút Đăng nhập ở màn chào');
  assert.equal(text(top().querySelector('.avatar')), 'B');
  assert.match(top().getAttribute('aria-label'), /^Tài khoản Anh Ba: đã đồng bộ/);
  top().click(); await tick(80);
  assert.match(sheetText(), /Anh Ba/);
  assert.ok(body().querySelector('.acc-head .avatar'));
  $('#sheet').close();
});

test('Cài đặt đã đăng nhập: một nút chính, danh sách việc, Đăng xuất và Xoá để riêng; thẻ Google Sheets thu gọn', async () => {
  await go('#cai-dat');
  const card = $('#view .acc-card');
  assert.equal(card.querySelectorAll('.btn.pri').length, 1);
  assert.deepEqual($$('#view .acc-list [data-accman]').map(b => b.dataset.accman), ['pass', 'name', 'sessions', 'export', 'photos', 'code']);
  const foot = card.querySelector('.acc-foot');
  assert.ok(foot.querySelector('[data-accout]') && foot.querySelector('[data-accman="delete"]'));
  const fold = $('#view details.fold');
  assert.ok(fold && !fold.open && /Đồng bộ Google Sheets/.test(text(fold.querySelector('summary'))));
  // Dùng thử 22/12/2026: bản có máy chủ không được nói "Nongdan không có máy chủ riêng"
  assert.doesNotMatch(text(fold), /không có máy chủ riêng/);
  assert.match(text(fold), /không đi qua máy chủ Nongdan/);
  $('#view .acc-list [data-accman="pass"]').click(); await tick(80);
  assert.match(sheetText(), /Đổi mật khẩu/);
  assert.match(sheetText(), /ít nhất 8 ký tự/);
  $('#sheet').close();
});

test('đăng nhập bằng phím Enter (gửi form)', async () => {
  await cloud.logout({ wipe: true }); await tick(80);
  await go('#hom-nay'); await tick(80);
  $('#view [data-acc]').click(); await tick(80);
  const f = body().querySelector('form.auth');
  set(f.querySelector('#ac-phone'), '0911222333');
  set(f.querySelector('#ac-pass'), 'matkhau123');
  f.requestSubmit(); await tick(400);
  assert.ok(cloud.loggedIn());
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
