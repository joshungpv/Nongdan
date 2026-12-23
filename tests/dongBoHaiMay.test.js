// Đồng bộ hai điện thoại cùng một tài khoản, mỗi máy là một app đầy đủ chạy riêng (tests/haiMay.js).
// Các tình huống lấy từ lượt dùng thử người mới, nhiều vườn, lượt 4 và lượt 5:
// cả hai máy mất mạng cùng sửa, ghi xong khoá máy ngay, sổ lớn đang gửi thì ghi thêm, đổi mật khẩu ở máy khác.
// Chạy với máy chủ giả: npm test. Với máy chủ thật: NONGDAN_API=http://...:3000 node --test tests/dongBoHaiMay.test.js
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mayChu, mo, cho } from './haiMay.js';

const may = mayChu();
const phone = '08' + String(Date.now()).slice(-8), pass = 'matkhau-thu-123';
const A = await mo('A', may), B = await mo('B', may);
const open = [A, B];
after(() => Promise.all(open.map(m => m.tat())));
const today = new Date().toISOString().slice(0, 10);

const dong = m => m.run(({ cloud }) => cloud.syncNow());
const status = m => m.run(({ cloud }) => cloud.getStatus());
const plotNames = m => m.run(({ S }) => S.plots.map(p => p.name).sort());
const signup = (m, a) => m.run(async ({ call, cloud }, a) => {
  const r = await call('POST', 'auth/signup', { body: { name: 'Chị Na', phone: a.phone, password: a.pass, consent: true, consentVer: 1 } });
  return cloud.begin(r.token, r.user, 'upload');
}, a);
const login = (m, a) => m.run(async ({ call, cloud }, a) => {
  const r = await call('POST', 'auth/login', { body: { phone: a.phone, password: a.pass } });
  return cloud.begin(r.token, r.user, 'replace');
}, a);

test('máy A tạo tài khoản với sổ có sẵn, máy B đăng nhập thấy đủ sổ', async () => {
  await A.run(async ({ store }) => {
    await store.save('plots', { id: 'lo1', name: 'Rẫy nhà chị Na', crop: 'ca_phe', trees: 650, rows: 20, cols: 33 });
    await store.save('plots', { id: 'lo2', name: 'Lô tiêu', crop: 'tieu', trees: 300, rows: 12, cols: 25 });
  });
  assert.equal(await signup(A, { phone, pass }), true);
  assert.equal((await status(A)).pending, 0);
  assert.equal(await login(B, { phone, pass }), true);
  assert.deepEqual(await plotNames(B), ['Lô tiêu', 'Rẫy nhà chị Na']);
});

test('cả hai máy mất mạng, sửa khác ô của cùng một trụ: có mạng lại thì giữ cả hai, không báo mất', async () => {
  const post = ({ imp, S }, patch) => imp('posts.js').then(m => m.savePost(S.plots.find(p => p.id === 'lo2'), 9, 20, patch));
  await A.run(post, { status: 'benh' });
  await dong(A); await dong(B);
  await A.run(({ mang }) => mang(false)); await B.run(({ mang }) => mang(false));
  await A.run(post, { note: 'Đã chống tạm bằng cọc' });
  await B.run(post, { job: 'Thay trụ bê tông' });
  await A.run(({ mang }) => mang(true)); await dong(A);
  await B.run(({ mang }) => mang(true)); await dong(B); await dong(A);
  const read = m => m.run(({ S }) => { const p = S.posts.find(x => x.row === 9 && x.col === 20); return [p.status, p.note, p.job]; });
  assert.deepEqual(await read(A), ['benh', 'Đã chống tạm bằng cọc', 'Thay trụ bê tông'], 'máy A có cả hai phần sửa');
  assert.deepEqual(await read(B), ['benh', 'Đã chống tạm bằng cọc', 'Thay trụ bê tông'], 'máy B có cả hai phần sửa');
  assert.equal((await A.run(({ cloud }) => cloud.lostList())).length + (await B.run(({ cloud }) => cloud.lostList())).length, 0);
});

const caBon = { id: 'ca1', date: today, type: 'bon', plotIds: ['lo1'], materials: [], labor: [], other: 0, note: 'Bón 5 bao' };
const sua = ({ S, store }, note) => store.saveShift({ ...structuredClone(S.shifts.find(s => s.id === 'ca1')), note });
const note = m => m.run(({ S }) => S.shifts.find(s => s.id === 'ca1')?.note);

test('cả hai máy mất mạng, sửa cùng ghi chú một ca: hai máy ra cùng một bản, bản kia còn xem lại được', async () => {
  await A.run(({ store }, ca) => store.saveShift(ca), caBon);
  await dong(A); await dong(B);
  assert.equal(await note(B), 'Bón 5 bao');
  await A.run(({ mang }) => mang(false)); await B.run(({ mang }) => mang(false));
  await A.run(sua, 'Bón 6 bao (vợ sửa)');
  await B.run(sua, 'Bón 5 bao rưỡi (chồng sửa)');
  await A.run(({ mang }) => mang(true)); await dong(A);
  await B.run(({ mang }) => mang(true)); await dong(B); await dong(A);
  assert.equal(await note(A), await note(B), 'hai máy cùng một bản');
  const lostB = await B.run(({ cloud }) => cloud.lostList());
  assert.equal(lostB.length, 1, 'máy gửi sau được báo đã ghi đè');
  const versions = await B.run(({ cloud }) => cloud.history('shifts', 'ca1'));
  assert.ok(versions.some(v => v.data?.note === 'Bón 6 bao (vợ sửa)'), 'máy chủ còn giữ bản của máy kia để lấy lại');
});

test('máy gửi trước có bản bị thay cũng được báo, xem và lấy lại được bản của mình (lượt 5, dùng thử 22/12)', async () => {
  const lostA = await A.run(({ cloud }) => cloud.lostList());
  assert.equal(lostA.length, 1, 'máy A được báo');
  assert.equal(lostA[0].mine, true);
  const seen = await A.run(async ({ env, imp }) => {
    const t = el => (el?.textContent || '').replace(/\s+/g, ' ');
    const toast = t(env.w.document.querySelector('#toast'));
    await (await imp('views/conflicts.js')).openLost(); await env.tick(50);
    env.w.document.querySelector('#sheet [data-lost="shifts|ca1"]').click(); await env.tick(300);
    return { toast, sheet: t(env.w.document.querySelector('#sheet')) };
  });
  assert.match(seen.toast, /Ca Bón phân .* vừa bị máy khác sửa đè cùng chỗ\. Đang dùng bản của máy kia/);
  assert.match(seen.sheet, /Đang dùng \(máy kia sửa\): Bón 5 bao rưỡi \(chồng sửa\)/);
  assert.match(seen.sheet, /Bản của máy này: Bón 6 bao \(vợ sửa\)/);
  await A.run(async ({ env }) => { env.w.document.querySelector('#sheet [data-take]').click(); await env.tick(200); });
  assert.equal(await note(A), 'Bón 6 bao (vợ sửa)', 'lấy lại bản của máy này');
  await dong(A); await dong(B);
  assert.equal(await note(B), 'Bón 6 bao (vợ sửa)', 'máy B nhận bản đã lấy lại');
});

test('sổ lớn đang gửi thì ghi thêm: tự gửi tiếp tới hết, máy kia thấy đủ (nhiều vườn)', async () => {
  await A.run(async ({ store }) => { for (let i = 1; i <= 150; i++) await store.save('plots', { id: 'v' + i, name: `Vườn ${i}`, crop: 'tieu', trees: 100 }); });
  await A.run(async ({ cloud, store }) => {
    const p = cloud.syncNow();
    await store.save('plots', { id: 'them', name: 'Lô ghi lúc đang gửi', crop: 'tieu', trees: 50 });
    await p;
  });
  const left = await cho(async () => (await status(A)).pending === 0, 10000);
  assert.ok(left, 'không còn thay đổi nằm chờ');
  await dong(B);
  const names = await plotNames(B);
  assert.equal(names.length, 153);
  assert.ok(names.includes('Lô ghi lúc đang gửi'));
});

test('ghi xong khoá máy ngay rồi tắt app (không chờ 5 giây): máy kia vẫn thấy (lượt 4)', async () => {
  const before = may.pushes.A || 0;
  await A.run(async ({ store, an }) => {
    await store.saveShift({ id: 'ca2', date: new Date().toISOString().slice(0, 10), type: 'khac', plotIds: ['lo1'], materials: [], labor: [], other: 0, note: 'Làm cỏ lô đồi' });
    an();
  });
  // App tự gửi sau 2 giây; khoá máy thì phải gửi ngay, nên chỉ chờ 1 giây
  assert.ok(await cho(() => (may.pushes.A || 0) > before, 1000), 'khoá máy là gửi ngay, không chờ hẹn giờ');
  await A.tat(); open.splice(open.indexOf(A), 1);
  await new Promise(r => setTimeout(r, 300));
  await dong(B);
  assert.ok(await B.run(({ S }) => S.shifts.some(s => s.id === 'ca2' && s.note === 'Làm cỏ lô đồi')));
});

test('đổi mật khẩu ở máy khác: máy B bị đăng xuất, có câu giải thích, sổ trên máy còn (lượt 4)', async () => {
  const C = await mo('C', may); open.push(C);
  assert.equal(await login(C, { phone, pass }), true);
  await C.run(({ call, cloud }, a) => call('POST', 'auth/password', { token: cloud.token(), body: { password: a.pass, newPassword: 'matkhau-moi-456' } }), { pass });
  await dong(B);
  const b = await B.run(async ({ cloud, S, env }) => {
    await env.go('#hom-nay');
    return { vao: cloud.loggedIn(), lo: S.plots.length, chu: env.view() };
  });
  assert.equal(b.vao, false, 'máy B đã bị đăng xuất');
  assert.ok(b.lo >= 150, 'sổ trên máy B còn');
  assert.match(b.chu, /mật khẩu vừa đổi ở máy khác/);
  assert.equal(await C.run(({ cloud }) => cloud.loggedIn()), true, 'máy đổi mật khẩu vẫn đăng nhập');
});
