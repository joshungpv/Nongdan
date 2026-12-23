// Dùng thử 22/12/2026 (vai có tài khoản, vợ chồng hai máy): máy A để app mở trên màn hình, máy B ghi một ca.
// Trước đây A không tự lấy về (90 giây vẫn chưa thấy), chỉ lấy khi chuyển app ra rồi vào lại, mà vào lại trong 10 giây cũng không lấy.
// Giờ app đang mở thì cứ khoảng 45 giây (POLL.every) hỏi máy chủ một lần; mở lại app thì lấy về ngay.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mayChu, mo, cho } from './haiMay.js';

const may = mayChu();
const A = await mo('A', may), B = await mo('B', may);
after(() => Promise.all([A, B].map(m => m.tat())));
const phone = '07' + String(Date.now()).slice(-8), pass = 'matkhau-thu-123', today = new Date().toISOString().slice(0, 10);
const vao = (m, mode) => m.run(async ({ call, cloud }, a) => {
  const r = await call('POST', a.mode === 'upload' ? 'auth/signup' : 'auth/login', { body: { name: 'Anh Năm', phone: a.phone, password: a.pass, consent: true, consentVer: 1 } });
  return cloud.begin(r.token, r.user, a.mode);
}, { phone, pass, mode });
const coCa = (m, id) => m.run(({ S }, id) => !!S.shifts.find(s => s.id === id), id);
const ghiCa = (m, id) => m.run(async ({ store, cloud }, a) => {
  await store.saveShift({ id: a.id, date: a.today, type: 'tuoi', plotIds: [], materials: [], labor: [], other: 100000 });
  await cloud.syncNow();
}, { id, today });

test('app đang mở tự lấy về phần máy kia vừa ghi, không cần chuyển app', async () => {
  assert.equal(await vao(A, 'upload'), true);
  assert.equal(await vao(B, 'replace'), true);
  await A.run(({ cloud }) => { cloud.POLL.every = 300; });
  await ghiCa(B, 'caB');
  assert.ok(await cho(() => coCa(A, 'caB'), 9000), 'máy A thấy ca của máy B khi đang mở app');
});

test('mở lại app ngay sau lần đồng bộ trước vẫn lấy về', async () => {
  await A.run(({ cloud }) => { cloud.POLL.every = 3600e3; });
  await A.run(({ cloud }) => cloud.syncNow());
  await ghiCa(B, 'caB2');
  await new Promise(r => setTimeout(r, 3200));
  await A.run(({ env }) => {
    const d = env.w.document;
    for (const v of ['hidden', 'visible']) { Object.defineProperty(d, 'visibilityState', { get: () => v, configurable: true }); d.dispatchEvent(new env.w.Event('visibilitychange')); }
  });
  assert.ok(await cho(() => coCa(A, 'caB2'), 3000), 'mở lại app thì lấy về');
});

test('app bị ẩn (khoá máy) thì không tự hỏi máy chủ', async () => {
  await A.run(({ cloud, env }) => {
    cloud.POLL.every = 300;
    Object.defineProperty(env.w.document, 'visibilityState', { get: () => 'hidden', configurable: true });
    Object.defineProperty(globalThis.document, 'visibilityState', { get: () => 'hidden', configurable: true });
  });
  await ghiCa(B, 'caB3');
  await new Promise(r => setTimeout(r, 1500));
  assert.equal(await coCa(A, 'caB3'), false, 'đang khoá máy thì để yên');
});
