// Dùng thử vai có tài khoản 24/12 (T1): máy thứ hai đã có sổ riêng, đăng nhập rồi chọn Gộp.
// Trước đây cả hai máy báo "17 mục vừa ghi đè" dù không ai sửa gì, vì cẩm nang mẫu có sẵn ở cả hai máy.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mayChu, mo } from './haiMay.js';

const may = mayChu();
const phone = '07' + String(Date.now()).slice(-8), pass = 'gop-so-hai-may';
const A = await mo('A', may), B = await mo('B', may);
after(() => Promise.all([A.tat(), B.tat()]));
const lost = m => m.run(({ cloud }) => cloud.lostList().map(x => `${x.store}:${x.id}`));

test('máy B có sổ riêng gộp vào tài khoản: cẩm nang mẫu giống nhau không bị báo ghi đè, sửa thật thì vẫn báo', async () => {
  assert.ok(await A.run(({ S }) => S.guide.length) > 0, 'máy mới có cẩm nang mẫu');
  await A.run(({ store }) => store.save('plots', { id: 'cf', name: 'Lô cà phê', crop: 'ca_phe', trees: 1000 }));
  await A.run(async ({ call, cloud }, a) => { const r = await call('POST', 'auth/signup', { body: { name: 'Chị Thảo', phone: a.phone, password: a.pass, consent: true, consentVer: 1 } }); return cloud.begin(r.token, r.user, 'upload'); }, { phone, pass });
  // Máy A sửa một mục cẩm nang trước khi máy B gộp
  const gid = await A.run(async ({ S, store, cloud }) => { const g = S.guide.find(x => x.crop === 'ca_phe'); await store.save('guide', { ...structuredClone(g), body: 'Ghi chú riêng của chị Thảo' }); await cloud.syncNow(); return g.id; });
  await B.run(({ store }) => store.save('plots', { id: 'bo', name: 'Lô bơ', crop: 'khac', trees: 60 }));
  await B.run(async ({ call, cloud }, a) => { const r = await call('POST', 'auth/login', { body: { phone: a.phone, password: a.pass } }); return cloud.begin(r.token, r.user, 'upload'); }, { phone, pass });
  await A.run(({ cloud }) => cloud.syncNow());
  assert.deepEqual(await lost(B), [`guide:${gid}`], 'máy B chỉ được báo đúng mục máy A đã sửa');
  assert.deepEqual(await lost(A), [`guide:${gid}`], 'máy A cũng chỉ một mục, xem lại và lấy lại được');
  const plots = await A.run(({ S }) => S.plots.map(p => p.name).sort());
  assert.deepEqual(plots, ['Lô bơ', 'Lô cà phê']);
});
