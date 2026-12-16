// App (trong jsdom) đồng bộ với máy chủ Nongdan thật. Chỉ chạy khi có máy chủ:
//   NONGDAN_API=http://<địa chỉ phần api>:3000 node --test tests/cloudMayChu.test.js
// Máy thứ hai được giả bằng cách gọi thẳng API của máy chủ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const API = process.env.NONGDAN_API;
const realFetch = globalThis.fetch;
const toServer = (url, o) => realFetch(API + '/api/' + String(url).split('/api/')[1], o);
const env = API ? await setup({ api: toServer }) : null;
after(() => env?.close());

const api = async (method, path, token, body) => {
  const r = await realFetch(`${API}/api/${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
};

test('app đồng bộ với máy chủ thật: đưa sổ lên, lấy thay đổi máy khác, hai máy cùng sửa, ảnh, xoá', { skip: !API && 'cần NONGDAN_API' }, async () => {
  const { S, store, tick } = env;
  const cloud = await import('../js/cloud.js');
  const db = await import('../js/db.js');
  const { SCHEMA } = await import('../js/migrate.js');
  const phone = '08' + String(Date.now()).slice(-8), password = 'matkhau-thu-123';
  await store.save('plots', { id: 'r1', name: 'Lô thật 1', crop: 'tieu', trees: 90 });
  await store.setSettings({ gardenName: 'Vườn thử máy chủ' });

  const r = await api('POST', 'auth/signup', null, { phone, password, name: 'Thử', consent: true, consentVer: 1 });
  assert.equal(await cloud.begin(r.token, r.user, 'upload'), true);
  assert.equal(cloud.getStatus().pending, 0);

  // Máy thứ hai đăng nhập, thấy lô và tên vườn
  const b = await api('POST', 'auth/login', null, { phone, password });
  let pull = await api('GET', 'sync/pull?since=0&limit=1000', b.token);
  const rec = (s, id) => pull.records.find(x => x.store === s && x.id === id);
  assert.equal(rec('plots', 'r1').data.name, 'Lô thật 1');
  assert.equal(rec('meta', 'garden').data.gardenName, 'Vườn thử máy chủ');

  // Máy thứ hai thêm lô, sửa tên vườn; máy này lấy về
  await api('POST', 'sync/push', b.token, { schema: SCHEMA, records: [
    { store: 'plots', id: 'r2', data: { id: 'r2', name: 'Lô thật 2', crop: 'tieu', trees: 50 }, baseRev: null },
    { store: 'meta', id: 'garden', data: { ...rec('meta', 'garden').data, gardenName: 'Vườn đổi ở máy kia' }, baseRev: rec('meta', 'garden').rev }] });
  await cloud.syncNow();
  assert.ok(S.plots.some(p => p.id === 'r2'));
  assert.equal(S.settings.gardenName, 'Vườn đổi ở máy kia');
  assert.equal(cloud.getStatus().pending, 0);

  // Hai máy cùng sửa lô 1: máy này gửi sau nên thắng, máy chủ báo một mục bị ghi đè
  pull = await api('GET', 'sync/pull?since=0&limit=1000', b.token);
  await api('POST', 'sync/push', b.token, { schema: SCHEMA, records: [{ store: 'plots', id: 'r1', data: { ...rec('plots', 'r1').data, name: 'Sửa ở máy kia' }, baseRev: rec('plots', 'r1').rev }] });
  await store.save('plots', { ...S.plots.find(p => p.id === 'r1'), name: 'Sửa ở máy này' });
  await cloud.syncNow();
  assert.equal(cloud.getStatus().overwritten, 1);
  pull = await api('GET', 'sync/pull?since=0&limit=1000', b.token);
  assert.equal(rec('plots', 'r1').data.name, 'Sửa ở máy này');

  // Ảnh lên máy chủ, xoá lô
  await db.put('photos', { id: 'anh-that', blob: new Blob([new Uint8Array([255, 216, 255, 224, 1, 2, 3, 255, 217])], { type: 'image/jpeg' }) });
  await store.remove('plots', 'r2');
  await cloud.syncNow();
  const ph = await api('GET', 'photos', b.token);
  assert.ok(ph.photos.some(p => p.id === 'anh-that'));
  pull = await api('GET', 'sync/pull?since=0&limit=1000', b.token);
  assert.equal(rec('plots', 'r2').deleted, true);

  // Tải dữ liệu tài khoản: file như sao lưu của app
  const { call } = await import('../js/cloudApi.js');
  const backup = await import('../js/backup.js');
  const file = JSON.parse(await (await call('GET', 'account/export', { token: cloud.token(), blob: true })).text());
  assert.equal(file.app, 'nongdan');
  assert.equal(file.version, SCHEMA);

  // Đăng xuất, xoá trên máy: dữ liệu trên máy chủ còn
  await cloud.logout({ wipe: true });
  await tick(100);
  assert.equal(S.plots.length, 0);
  pull = await api('GET', 'sync/pull?since=0&limit=1000', b.token);
  assert.equal(rec('plots', 'r1').deleted, false);

  // File tải về mở lại được vào máy trống
  await backup.restore(file);
  await tick(100);
  assert.equal(S.plots.find(p => p.id === 'r1').name, 'Sửa ở máy này');
  assert.equal(S.settings.gardenName, 'Vườn đổi ở máy kia');

  // Xoá tài khoản: sai mật khẩu thì không xoá; đúng thì đăng nhập không được nữa
  await assert.rejects(api('POST', 'account/delete', b.token, { password: 'sai-mat-khau', confirm: 'XOA' }), /Mật khẩu không đúng/);
  await api('POST', 'account/delete', b.token, { password, confirm: 'XOA' });
  await assert.rejects(api('POST', 'auth/login', null, { phone, password }), /Sai số điện thoại hoặc mật khẩu/);
  assert.deepEqual(env.errors, []);
});
