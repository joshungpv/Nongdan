// Tài khoản Nongdan (bản 2.0.0): tạo tài khoản, đưa sổ trên máy lên, sổ thay đổi, lấy về thay đổi từ máy khác,
// hai máy cùng sửa, mất mạng rồi có mạng lại, ảnh, hết phiên, gộp hay thay sổ khi đăng nhập, đăng xuất không xoá sổ trên tài khoản.
// Máy chủ ở đây là máy chủ giả trong bộ nhớ (tests/fakeServer.js); máy chủ thật thử trong server/tests và tests/e2e.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { w, S, store, tick, $, text, view, go, set } = env;
const cloud = await import('../js/cloud.js');
const db = await import('../js/db.js');
after(() => env.close());

const body = () => $('#sheet .sh-body');
const sheetText = () => text($('#sheet'));
const askText = () => text($('#ask'));
const answer = async yes => { $(`#ask [data-a="${yes ? 1 : 0}"]`).click(); await tick(120); };
const plot = (id, name) => ({ id, name, crop: 'tieu', trees: 100 });
const setOnline = on => {
  for (const n of [w.navigator, globalThis.navigator]) Object.defineProperty(n, 'onLine', { get: () => on, configurable: true });
};

test('màn chào có ô đăng nhập khi app chạy cùng máy chủ Nongdan', async () => {
  await tick(100);
  assert.ok(cloud.getStatus().server, 'nhận ra có máy chủ');
  await go('#hom-nay');
  assert.match(view(), /Dùng trên nhiều máy\?/);
});

test('tạo tài khoản: phải đánh dấu đồng ý, mã khôi phục hiện một lần, sổ trên máy được đưa lên', async () => {
  await store.save('plots', plot('p1', 'Lô 1'));
  await store.setSettings({ gardenName: 'Vườn nhà Ba' });
  await go('#cai-dat');
  assert.match(view(), /Tài khoản/);
  $('#view [data-acc]').click(); await tick(80);
  assert.match(sheetText(), /Đăng nhập/);
  body().querySelector('[data-new]').click(); await tick(80);
  assert.match(sheetText(), /Tạo tài khoản/);
  assert.match(sheetText(), /Hà Nội/, 'nói dữ liệu ở đâu');
  assert.match(sheetText(), /Zalo 0900000000/, 'nói ai giữ dữ liệu');
  assert.equal(body().querySelector('#ac-ok').checked, false, 'ô đồng ý không đánh sẵn');
  set(body().querySelector('#ac-name'), 'Anh Ba');
  set(body().querySelector('#ac-phone'), '0912345678');
  set(body().querySelector('#ac-pass'), 'matkhau123');
  body().querySelector('[data-make]').click(); await tick(80);
  assert.match(text(body().querySelector('.form-err')), /Tôi đồng ý/, 'báo ngay trong hộp, không chỉ hiện chớp nhoáng');
  assert.equal(body().querySelector('.form-err').hidden, false);
  assert.equal(srv.users.size, 0, 'chưa đồng ý thì chưa tạo');
  body().querySelector('#ac-ok').checked = true;
  body().querySelector('[data-make]').click(); await tick(80);
  assert.match(sheetText(), /ABCD-EFGH-JKMN/, 'hiện mã khôi phục');
  body().querySelector('[data-done]').click(); await tick(400);
  assert.ok(cloud.loggedIn());
  assert.equal(srv.get('plots', 'p1')?.data.name, 'Lô 1', 'lô trên máy đã lên tài khoản');
  assert.equal(srv.get('meta', 'garden')?.data.gardenName, 'Vườn nhà Ba', 'tên vườn cũng lên');
  assert.equal(cloud.getStatus().pending, 0);
  assert.equal(cloud.getStatus().phase, 'ok');
});

test('sửa và xoá trên máy được ghi vào sổ thay đổi rồi gửi lên', async () => {
  await store.save('plots', { ...S.plots.find(p => p.id === 'p1'), name: 'Lô 1 (sau nhà)' });
  await store.save('plots', plot('p2', 'Lô 2'));
  assert.equal(cloud.getStatus().pending, 2);
  await cloud.syncNow();
  assert.equal(srv.get('plots', 'p1').data.name, 'Lô 1 (sau nhà)');
  await store.remove('plots', 'p2');
  await cloud.syncNow();
  assert.equal(srv.get('plots', 'p2').deleted, true);
  assert.equal(cloud.getStatus().pending, 0);
});

test('lấy về thay đổi từ máy khác, nhiều lượt, cả tên vườn', async () => {
  for (let i = 1; i <= 5; i++) srv.other('plots', `m${i}`, plot(`m${i}`, `Lô máy khác ${i}`));
  srv.other('meta', 'garden', { id: 'garden', gardenName: 'Vườn Ba Hai', waterEvery: 5 });
  srv.other('plots', 'p1', null, true);
  await cloud.syncNow();
  assert.equal(S.plots.filter(p => p.id.startsWith('m')).length, 5, 'đủ 5 lô qua nhiều lượt');
  assert.ok(!S.plots.some(p => p.id === 'p1'), 'lô máy khác xoá thì máy này cũng xoá');
  assert.equal(S.settings.gardenName, 'Vườn Ba Hai');
  assert.equal(cloud.getStatus().pending, 0, 'đồ lấy về không bị gửi ngược lên');
  assert.equal((await db.get('plots', 'm3')).name, 'Lô máy khác 3', 'ghi cả vào máy');
});

test('hai máy cùng sửa một lô: bản gửi sau thắng và báo cho người dùng', async () => {
  await store.save('plots', { ...S.plots.find(p => p.id === 'm1'), name: 'Lô 1 sửa ở máy này' });
  srv.other('plots', 'm1', plot('m1', 'Lô 1 sửa ở máy kia'));
  await cloud.syncNow();
  assert.equal(srv.get('plots', 'm1').data.name, 'Lô 1 sửa ở máy này');
  assert.equal(S.plots.find(p => p.id === 'm1').name, 'Lô 1 sửa ở máy này');
  assert.equal(cloud.getStatus().overwritten, 1);
  $('#syncTop').click(); await tick(80);
  assert.match(sheetText(), /1 mục vừa ghi đè bản sửa ở máy khác/);
  $('#sheet').close();
});

test('mất mạng: vẫn ghi trên máy, báo còn chờ gửi, có mạng lại thì tự gửi', async () => {
  setOnline(false);
  await store.save('plots', plot('p3', 'Lô ghi lúc mất mạng'));
  assert.equal(await cloud.syncNow(), false);
  assert.equal(cloud.getStatus().phase, 'offline');
  await go('#hom-nay');
  assert.match(view(), /Còn 1 thay đổi chưa gửi lên tài khoản, sẽ gửi khi có mạng/);
  setOnline(true);
  w.dispatchEvent(new w.Event('online'));
  await tick(900);
  assert.equal(srv.get('plots', 'p3')?.data.name, 'Lô ghi lúc mất mạng');
  assert.match(view(), /Đã đồng bộ tài khoản lúc/);
});

test('máy chủ không trả lời: báo lỗi, giữ thay đổi để gửi lần sau', async () => {
  await store.save('plots', plot('p4', 'Lô 4'));
  srv.fail = { status: 500, error: 'Máy chủ đang bận' };
  assert.equal(await cloud.syncNow(), false);
  assert.equal(cloud.getStatus().phase, 'error');
  assert.equal(cloud.getStatus().pending, 1);
  await cloud.syncNow();
  assert.equal(srv.get('plots', 'p4')?.data.name, 'Lô 4');
});

test('ảnh: gửi ảnh mới, lấy ảnh máy khác chụp, xoá ảnh đã bỏ', async () => {
  await db.put('photos', { id: 'ph1', blob: new Blob(['anh1'], { type: 'image/jpeg' }) });
  srv.photos.set('ph2', new Blob(['anh2'], { type: 'image/jpeg' }));
  await cloud.syncNow();
  assert.ok(srv.photos.has('ph1'), 'ảnh chụp ở máy này đã lên');
  assert.ok(await db.get('photos', 'ph2'), 'ảnh máy khác đã về');
  await db.del('photos', 'ph1');
  await cloud.syncNow();
  assert.ok(!srv.photos.has('ph1'), 'ảnh xoá ở máy này thì xoá trên tài khoản');
  assert.ok(srv.photos.has('ph2'));
});

test('máy chủ có dữ liệu từ bản Nongdan mới hơn: không ghi đè, nhắc cập nhật', async () => {
  srv.schema = 99;
  await cloud.syncNow();
  assert.equal(cloud.getStatus().phase, 'update');
  assert.match(cloud.getStatus().error, /cập nhật/);
  srv.schema = 0;
  await cloud.syncNow();
  assert.equal(cloud.getStatus().phase, 'ok');
});

test('phiên đăng nhập hết: thôi đồng bộ, sổ trên máy vẫn giữ', async () => {
  const n = S.plots.length;
  srv.fail = { status: 401, error: 'Cần đăng nhập' };
  await cloud.syncNow();
  assert.equal(cloud.loggedIn(), false);
  assert.equal(cloud.getStatus().phase, 'out');
  assert.equal(S.plots.length, n, 'không mất gì trên máy');
  // Lượt 4: hộp Đăng nhập nói vì sao máy này bị đăng xuất
  assert.equal(w.localStorage.getItem(cloud.OUT_KEY), '1');
  srv.fail = null;
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  assert.match(sheetText(), /mật khẩu vừa đổi ở máy khác hoặc phiên đăng nhập đã hết/);
  $('#sheet [data-close]').click(); await tick();
});

test('đăng nhập lại khi máy có sổ riêng: hỏi đồng ý cách lưu mới, rồi hỏi gộp hay bỏ sổ trên máy', async () => {
  await store.save('plots', plot('p-rieng', 'Lô chỉ có trên máy'));
  srv.users.get('0912345678').consentVer = 0;
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), '0912345678');
  set(body().querySelector('#ac-pass'), 'saimatkhau');
  body().querySelector('[data-login]').click(); await tick(80);
  const err = body().querySelector('.form-err');
  assert.match(text(err), /Sai số điện thoại hoặc mật khẩu/);
  assert.equal(err.hidden, false, 'lỗi nằm trên nút Đăng nhập');
  set(body().querySelector('#ac-pass'), 'matkhau123');
  assert.equal(err.hidden, true, 'gõ lại thì dòng lỗi ẩn');
  body().querySelector('[data-login]').click(); await tick(120);
  assert.match(sheetText(), /Đồng ý cách lưu dữ liệu/);
  body().querySelector('#ac-ok').checked = true;
  body().querySelector('[data-ok]').click(); await tick(120);
  assert.equal(srv.users.get('0912345678').consentVer, 1);
  assert.match(askText(), /Tài khoản này đã có sổ vườn/);
  assert.match(askText(), /Không đăng nhập.*Gộp sổ trên máy vào tài khoản.*Bỏ sổ trên máy, lấy sổ tài khoản/s);
  $('#ask [data-a="2"]').click(); await tick(120); // bỏ sổ trên máy
  assert.match(askText(), /Bỏ sổ vườn trên máy này/);
  await answer(true);
  await tick(300);
  assert.ok(cloud.loggedIn());
  assert.equal(w.localStorage.getItem(cloud.OUT_KEY), null, 'đăng nhập lại thì thôi báo');
  assert.ok(!S.plots.some(p => p.id === 'p-rieng'), 'sổ riêng trên máy đã bỏ');
  assert.ok(S.plots.some(p => p.id === 'p3'), 'sổ của tài khoản đã về');
  assert.equal(S.settings.gardenName, 'Vườn Ba Hai');
  assert.ok(!srv.get('plots', 'p-rieng'), 'sổ bỏ đi không lên tài khoản');
});

test('đăng xuất và xoá trên máy mượn: sổ trên tài khoản còn nguyên', async () => {
  const before = srv.rev;
  await go('#cai-dat');
  $('#view [data-accout]').click(); await tick(80);
  assert.match(askText(), /Đăng xuất trên máy này\?/);
  assert.match(askText(), /Không đăng xuất.*Đăng xuất, giữ sổ trên máy.*Đăng xuất và xoá sổ trên máy/s);
  $('#ask [data-a="2"]').click(); await tick(120);
  assert.equal(cloud.loggedIn(), false);
  assert.equal(S.plots.length, 0, 'máy này đã sạch');
  assert.equal(srv.rev, before, 'không gửi việc xoá lên tài khoản');
  assert.equal(srv.get('plots', 'p3').deleted, false);
});

test('Xoá toàn bộ khi đang đăng nhập: đăng xuất trước, sổ trên tài khoản không bị xoá', async () => {
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), '0912345678');
  set(body().querySelector('#ac-pass'), 'matkhau123');
  body().querySelector('[data-login]').click(); await tick(400);
  assert.ok(!$('#ask').open, 'máy trống thì không hỏi gộp');
  assert.ok(cloud.loggedIn());
  assert.ok(S.plots.some(p => p.id === 'p3'));
  const before = srv.rev;
  await go('#cai-dat');
  $('#view [data-wipe]').click(); await tick(80);
  assert.match(askText(), /Máy này sẽ đăng xuất/);
  set($('#ask-word'), 'XOA'); // xoá sổ thật phải gõ XOA
  await answer(true); await tick(200);
  assert.equal(cloud.loggedIn(), false);
  assert.equal(S.plots.length, 0);
  assert.equal(srv.rev, before);
  assert.equal(srv.get('plots', 'p3').deleted, false);
  assert.deepEqual(env.errors, []);
});
