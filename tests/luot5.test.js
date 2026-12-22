// Dùng thử lượt 5 (22/12/2026, bản mới, có và không đăng nhập): tạo tài khoản hay đăng nhập lúc đang xem vườn mẫu
// không còn mất phần tự ghi; hai máy sửa cùng một ca thì xem và lấy lại được bản của máy kia; hái chung chia theo số cây;
// hộp Phơi xong nói kg/cây với cà phê.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
const env = await setup({ api: srv.fetch });
const { S, store, tick, $, text, go, set } = env;
const cloud = await import('../js/cloud.js');
after(() => env.close());
const body = () => $('#sheet .sh-body');
const sheetText = () => text($('#sheet'));
const today = new Date().toISOString().slice(0, 10);

async function signup(phone) {
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  body().querySelector('[data-new]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), phone);
  set(body().querySelector('#ac-pass'), 'matkhau123');
  body().querySelector('#ac-ok').checked = true;
  body().querySelector('[data-make]').click(); await tick(150);
  body().querySelector('[data-done]')?.click(); await tick(400);
}

test('đang xem vườn mẫu, tự thêm lô rồi tạo tài khoản: lô tự thêm được giữ và đưa lên, phần mẫu bỏ', async () => {
  await tick(100);
  await go('#hom-nay');
  $('#view [data-sample]').click(); await tick(500);
  assert.ok(S.settings.sample);
  await store.save('plots', { id: 'na', name: 'Rẫy nhà chị Na', crop: 'ca_phe', trees: 650 });
  await signup('0987000111');
  assert.ok(cloud.loggedIn());
  assert.deepEqual(S.plots.map(p => p.name), ['Rẫy nhà chị Na'], 'giữ lô tự thêm, bỏ lô mẫu');
  assert.equal(S.settings.sample, false);
  assert.notEqual(S.settings.gardenName, 'Vườn mẫu', 'tên vườn mẫu không lên tài khoản');
  assert.equal(srv.get('plots', 'na')?.data.name, 'Rẫy nhà chị Na', 'lô tự thêm đã lên tài khoản');
  assert.ok(![...srv.records.values()].some(r => r.store === 'plots' && r.data?.name === 'Lô A'), 'lô mẫu không lên tài khoản');
});

test('đăng nhập tài khoản có sẵn lúc đang xem vườn mẫu: hỏi phần tự ghi, gộp thì giữ cả hai', async () => {
  await cloud.logout({ remote: false, wipe: true }); await tick(100);
  await go('#hom-nay');
  $('#view [data-sample]').click(); await tick(500);
  await store.save('plots', { id: 'moi', name: 'Lô mới tự thêm', crop: 'ca_phe', trees: 300 });
  await go('#cai-dat');
  $('#view [data-acc]').click(); await tick(80);
  set(body().querySelector('#ac-phone'), '0987000111');
  set(body().querySelector('#ac-pass'), 'matkhau123');
  body().querySelector('[data-login]').click(); await tick(150);
  assert.match(text($('#ask')), /1 lô bạn tự ghi lúc xem vườn mẫu/);
  $('#ask [data-a="1"]').click(); await tick(500); // Gộp
  assert.deepEqual(S.plots.map(p => p.name).sort(), ['Lô mới tự thêm', 'Rẫy nhà chị Na']);
  assert.equal(srv.get('plots', 'moi')?.data.name, 'Lô mới tự thêm');
});

test('hai máy sửa cùng một ca: báo tên ca, xem bản của máy kia, lấy lại được', async () => {
  await store.saveShift({ id: 'ca1', date: today, type: 'bon', plotIds: ['na'], materials: [], labor: [], other: 0, note: 'Bón 5 bao' });
  await cloud.syncNow();
  const mine = S.shifts.find(s => s.id === 'ca1');
  srv.other('shifts', 'ca1', { ...structuredClone(mine), note: 'Bón 5 bao (chồng sửa)' });
  await store.saveShift({ ...mine, note: 'Bón 6 bao (vợ sửa)' });
  await cloud.syncNow();
  assert.equal(cloud.lostList().length, 1);
  assert.match(text($('#toast')), /Ca Bón phân .*Rẫy nhà chị Na vừa được máy khác sửa cùng chỗ/);
  $('#syncTop').click(); await tick(80);
  assert.match(sheetText(), /1 mục vừa ghi đè bản sửa ở máy khác/);
  body().querySelector('[data-lost]').click(); await tick(80);
  body().querySelector('[data-lost="shifts|ca1"]').click(); await tick(150);
  assert.match(sheetText(), /Đang dùng: Bón 6 bao \(vợ sửa\)/);
  assert.match(sheetText(), /Máy kia: Bón 5 bao \(chồng sửa\)/);
  body().querySelector('[data-take]').click(); await tick(150);
  assert.equal(S.shifts.find(s => s.id === 'ca1').note, 'Bón 5 bao (chồng sửa)');
  assert.equal(cloud.lostList().length, 0);
  await cloud.syncNow();
  assert.equal(srv.get('shifts', 'ca1').data.note, 'Bón 5 bao (chồng sửa)', 'bản lấy lại đã lên tài khoản');
});

test('hái chung hai lô: số ký chia theo số cây, không chia đều', async () => {
  const { plotBalances } = await import('../js/plotKg.js');
  const kg = plotBalances([{ id: 'h', kind: 'thu', date: today, plotIds: ['na', 'moi'], product: 'Cà phê tươi', qty: 950 }]);
  assert.equal(Math.round(Object.values(kg.na)[0]), 650);
  assert.equal(Math.round(Object.values(kg.moi)[0]), 300);
});

test('hộp Phơi xong: vườn cà phê nói kg/cây', async () => {
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick(80);
  assert.match(sheetText(), /tính kg\/cây theo hàng khô/);
  assert.doesNotMatch(sheetText(), /kg\/trụ/);
  $('#sheet [data-close]').click(); await tick();
});
