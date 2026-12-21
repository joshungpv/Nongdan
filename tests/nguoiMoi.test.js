// Người mới (dùng thử 21/12/2026): tạo tài khoản, khảo sát vườn mới, đặt vụ mới.
// Sửa: đăng nhập trước khi hiện mã khôi phục; gộp theo từng ô khi hai máy sửa một trụ; thẻ "Vườn mới, làm tiếp";
// việc theo trụ lên Hôm nay và Lịch; Cài đặt đưa phần Vườn lên đầu; mặt hàng trùng tên; người làm mới ngay trên trụ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';
import { merge3 } from '../server/src/merge.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { S, store, $, tick, text, view, go, set } = env;
const cloud = await import('../js/cloud.js');
after(() => env.close());
const body = () => $('#sheet .sh-body');
const sheetText = () => text($('#sheet'));

test('màn chào có nút Tạo tài khoản cho người mới', async () => {
  await tick(100);
  await go('#hom-nay');
  assert.ok($('#view [data-signup]'), 'có nút Tạo tài khoản');
  $('#view [data-signup]').click(); await tick(80);
  assert.match(sheetText(), /Tạo tài khoản/);
});

test('tạo tài khoản: báo hết chỗ thiếu một lần', async () => {
  set(body().querySelector('#ac-phone'), '09876');
  set(body().querySelector('#ac-pass'), 'abc123');
  body().querySelector('[data-make]').click(); await tick(80);
  const err = text(body().querySelector('.form-err'));
  assert.match(err, /10 số/); assert.match(err, /8 ký tự/); assert.match(err, /Tôi đồng ý/);
  assert.equal(srv.users.size, 0);
});

test('tạo tài khoản: đã đăng nhập trước khi hiện mã khôi phục; chưa bấm Đã cất mã thì Cài đặt nhắc', async () => {
  set(body().querySelector('#ac-phone'), '0987 654 321');
  set(body().querySelector('#ac-pass'), 'tutieu2027');
  body().querySelector('#ac-ok').checked = true;
  body().querySelector('[data-make]').click(); await tick(400);
  assert.match(sheetText(), /ABCD-EFGH-JKMN/, 'hiện mã khôi phục');
  assert.ok(cloud.loggedIn(), 'tắt app ngay ở màn mã khôi phục thì máy vẫn đã đăng nhập');
  $('#sheet [data-close]').click(); await tick(80);
  await go('#cai-dat');
  assert.match(view(), /chưa bấm "Đã cất mã"/);
  $('#view [data-accman="code"]').click(); await tick(80);
  set(body().querySelector('#am-pass'), 'tutieu2027');
  body().querySelector('[data-go]').click(); await tick(150);
  assert.match(sheetText(), /NEWC-ODE2-3456/, 'lấy được mã mới');
  body().querySelector('[data-done]').click(); await tick(150);
  await go('#cai-dat');
  assert.doesNotMatch(view(), /chưa bấm "Đã cất mã"/, 'cất mã rồi thì thôi nhắc');
});

test('vườn chưa có lô: Cài đặt đưa phần Vườn lên trước thẻ Tài khoản, ô tên vườn để trống', async () => {
  await go('#cai-dat');
  const html = $('#view').innerHTML;
  assert.ok(html.indexOf('id="vuon"') < html.indexOf('acc-card'), 'Thêm lô thấy ngay, không phải cuộn qua thẻ Tài khoản');
  assert.equal($('#garden').value, '', 'không điền sẵn "Vườn nhà mình"');
});

test('tạo lô xong: Hôm nay có thẻ Vườn mới, làm tiếp; bước nào xong thì gạch; Ẩn được', async () => {
  await store.save('plots', { id: 'l1', name: 'Lô trên đồi', crop: 'tieu', trees: 400, rows: 16, cols: 25 });
  await go('#hom-nay');
  assert.match(view(), /Vườn mới, làm tiếp/);
  assert.match(view(), /còn 5 bước/);
  assert.match(view(), /Kho chưa có hàng/, 'kho trống thì không ghi "Kho còn đủ"');
  await store.save('seasons', { id: 'v1', name: 'Vụ 2026–2027', from: '2026-12-21', to: '2027-04-30' });
  await go('#hom-nay');
  assert.match(view(), /còn 4 bước/);
  assert.ok($('.setup-card li.done'), 'bước đặt vụ đã gạch');
  $('#view [data-setuphide]').click(); await tick(80);
  await go('#hom-nay');
  assert.doesNotMatch(view(), /Vườn mới, làm tiếp/);
});

test('giao việc trụ cho người làm mới ngay trên trụ; việc lên Hôm nay và Lịch', async () => {
  await go('#so-do');
  $('.pmap [data-r="3"][data-c="7"]').click(); await tick();
  $('#sheet [data-iss="Vàng lá"]').click();
  $('#sheet [data-job="Phun thuốc gốc"]').click();
  set($('#sheet #po-worker'), '_new', 'change');
  assert.equal($('#sheet #po-nw').hidden, false, 'hiện ô tên người làm mới');
  set($('#sheet #po-newworker'), 'Chú Năm');
  $('#sheet [data-save]').click(); await tick(80);
  const w = S.workers.find(x => x.name === 'Chú Năm');
  assert.ok(w, 'tạo người làm');
  assert.equal(store.byId('posts', 'l1:3:7').workerId, w.id);
  await go('#hom-nay');
  assert.match(view(), /1 việc theo trụ chưa làm/);
  assert.match(view(), /Chú Năm 1/);
  await go('#lich');
  assert.match(view(), /1 việc theo trụ chưa làm/);
});

test('kho trống bấm Nhập hàng: nói tạo mặt hàng trước; tạo trùng tên thì hỏi dùng mặt hàng có sẵn', async () => {
  await go('#kho');
  $('#view [data-buy]').click(); await tick();
  assert.match(sheetText(), /Kho chưa có mặt hàng nào/);
  set($('#i-name'), 'Vôi bột'); $('#sheet [data-save]').click(); await tick(80);
  assert.match(sheetText(), /Nhập hàng/, 'lưu mặt hàng xong sang bước nhập hàng');
  $('#sheet [data-close]').click(); await tick();
  $('#view [data-buy]').click(); await tick();
  $('#sheet [data-newitem]').click(); await tick();
  set($('#i-name'), ' vôi BỘT '); $('#sheet [data-save]').click(); await tick(80);
  assert.match(text($('#ask')), /Kho đã có "Vôi bột"/);
  $('#ask [data-a="1"]').click(); await tick(80);
  assert.equal(S.items.filter(i => /vôi/i.test(i.name)).length, 1, 'không tạo dòng trùng');
});

test('hai máy sửa cùng một trụ: gộp theo từng ô, không mất ghi chú của máy kia', async () => {
  await cloud.syncNow(); await tick(80);
  const x = store.byId('posts', 'l1:3:7');
  assert.ok(srv.get('posts', x.id), 'trụ đã lên tài khoản');
  // Máy khác đổi ghi chú; máy này (chưa kéo về) đổi việc
  srv.other('posts', x.id, { ...srv.get('posts', x.id).data, note: 'Vàng lá, đã chống tạm bằng cọc' });
  await store.save('posts', { ...x, job: 'Thay trụ bê tông' });
  await cloud.syncNow(); await tick(80);
  const now = store.byId('posts', x.id);
  assert.equal(now.note, 'Vàng lá, đã chống tạm bằng cọc', 'giữ ghi chú máy kia');
  assert.equal(now.job, 'Thay trụ bê tông', 'giữ việc máy này');
  assert.equal(srv.get('posts', x.id).data.note, now.note);
  assert.equal(cloud.getStatus().overwritten, 0, 'không ô nào bị ghi đè');
});

test('gộp ba bên: cùng một ô hai bên sửa khác nhau thì bên gửi sau thắng và báo; lịch sử trụ nối lại', () => {
  const base = { id: 'a', note: 'x', job: '', log: [{ date: '2026-12-01', note: 'x' }] };
  const mine = { id: 'a', note: 'y', job: 'Tưới gốc', log: [...base.log, { date: '2026-12-03', note: 'y' }] };
  const cur = { id: 'a', note: 'z', job: '', log: [...base.log, { date: '2026-12-02', note: 'z' }] };
  const m = merge3(base, mine, cur);
  assert.equal(m.clash, true);
  assert.equal(m.data.note, 'y');
  assert.equal(m.data.job, 'Tưới gốc');
  assert.deepEqual(m.data.log.map(l => l.date), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.equal(merge3(base, { ...base, job: 'Tưới gốc' }, { ...base, note: 'z' }).clash, false);
});
