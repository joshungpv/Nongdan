// Dùng thử vai có tài khoản 24/12 (T2): cài đặt vườn (tên vườn, số ngày tưới...) khi hai máy cùng tài khoản.
// Trước đây hai máy đổi hai ô khác nhau trước khi kịp đồng bộ thì ô của máy gửi trước mất im lặng,
// và lúc gộp sổ, tên vườn của tài khoản bị tên trên máy mới đăng nhập thay mà không hỏi.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mayChu, mo } from './haiMay.js';

const may = mayChu();
const phone = '07' + String(Date.now() + 7).slice(-8), pass = 'cai-dat-hai-may';
const A = await mo('A', may), B = await mo('B', may);
after(() => Promise.all([A.tat(), B.tat()]));
const dong = m => m.run(({ cloud }) => cloud.syncNow());
const cd = m => m.run(({ S }) => [S.settings.gardenName, S.settings.waterEvery]);

test('máy B có sổ riêng gộp vào tài khoản: tên vườn của tài khoản giữ nguyên', async () => {
  await A.run(async ({ store }) => { await store.setSettings({ gardenName: 'Vườn cà phê nhà Thảo' }); await store.save('plots', { id: 'cf', name: 'Lô cà phê', crop: 'ca_phe', trees: 1000 }); });
  await A.run(async ({ call, cloud }, a) => { const r = await call('POST', 'auth/signup', { body: { name: 'Chị Thảo', phone: a.phone, password: a.pass, consent: true, consentVer: 1 } }); return cloud.begin(r.token, r.user, 'upload'); }, { phone, pass });
  await B.run(async ({ store }) => { await store.setSettings({ gardenName: 'Rẫy anh Phúc' }); await store.save('plots', { id: 'bo', name: 'Lô bơ', crop: 'khac', trees: 60 }); });
  await B.run(async ({ call, cloud }, a) => { const r = await call('POST', 'auth/login', { body: { phone: a.phone, password: a.pass } }); return cloud.begin(r.token, r.user, 'upload'); }, { phone, pass });
  await dong(A);
  assert.equal((await cd(A))[0], 'Vườn cà phê nhà Thảo');
  assert.equal((await cd(B))[0], 'Vườn cà phê nhà Thảo', 'máy B lấy tên vườn của tài khoản');
});

test('hai máy mất sóng, đổi hai ô cài đặt khác nhau: có sóng lại thì giữ cả hai', async () => {
  for (const m of [A, B]) await m.run(({ mang }) => mang(false));
  await A.run(({ store }) => store.setSettings({ waterEvery: 12 }));
  await B.run(({ store }) => store.setSettings({ gardenName: 'Vườn nhà Phúc Thảo' }));
  for (const m of [A, B]) await m.run(({ mang }) => mang(true));
  await dong(A); await dong(B); await dong(A);
  assert.deepEqual(await cd(A), ['Vườn nhà Phúc Thảo', 12], 'máy A có cả tên mới và số ngày tưới');
  assert.deepEqual(await cd(B), ['Vườn nhà Phúc Thảo', 12], 'máy B cũng vậy');
  // Đổi tiếp ở một máy vẫn sang máy kia như cũ
  await B.run(({ store }) => store.setSettings({ waterEvery: 10 })); await dong(B); await dong(A);
  assert.deepEqual(await cd(A), ['Vườn nhà Phúc Thảo', 10]);
});
