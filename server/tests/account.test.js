// Ảnh trên máy chủ, tải toàn bộ dữ liệu, xoá tài khoản (xoá hết, kể cả ảnh).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { start, signup, q } from './helper.js';

let api, stop, A, B;
before(async () => { ({ api, stop } = await start()); A = await signup(api); B = await signup(api); });
after(() => stop());
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 0xff, 0xd9]);
const putPhoto = (token, id, body = jpg, headers = {}) => api('PUT', '/api/photos/' + id, { token, raw: body, headers: { 'content-type': 'image/jpeg', ...headers } });

test('gửi, lấy, liệt kê, xoá ảnh; ảnh vườn khác không lấy được', async () => {
  const sum = createHash('sha256').update(jpg).digest('hex');
  const r = await putPhoto(A.token, 'anh1', jpg, { 'x-sha256': sum });
  assert.equal(r.status, 200);
  assert.equal(r.body.sha256, sum);
  assert.equal((await putPhoto(A.token, 'anh2', jpg, { 'x-sha256': 'ab'.repeat(32) })).status, 400, 'hỏng giữa đường');
  assert.equal((await putPhoto(A.token, '../thoat', jpg)).status, 404, 'không ra ngoài thư mục');
  assert.equal((await putPhoto(A.token, 'anh..2', jpg)).status, 400);
  assert.equal((await api('PUT', '/api/photos/anh3', { token: A.token, raw: 'abc', headers: { 'content-type': 'text/html' } })).status, 415);
  assert.equal((await putPhoto(A.token, 'to', Buffer.alloc(2 * 1024 * 1024 + 1))).status, 413);
  const got = await api('GET', '/api/photos/anh1', { token: A.token });
  assert.equal(got.status, 200);
  assert.equal(got.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(Buffer.from(got.body), jpg);
  assert.equal((await api('GET', '/api/photos/anh1', { token: B.token })).status, 404);
  assert.deepEqual((await api('GET', '/api/photos', { token: A.token })).body.photos.map(p => p.id), ['anh1']);
  await putPhoto(A.token, 'anh9');
  assert.equal((await api('DELETE', '/api/photos/anh9', { token: A.token })).status, 200);
  assert.equal((await api('GET', '/api/photos/anh9', { token: A.token })).status, 404);
});

test('tải toàn bộ dữ liệu: file JSON như sao lưu, và ảnh dạng .zip', async () => {
  await api('POST', '/api/sync/push', { token: A.token, body: { schema: 4, records: [
    { store: 'shifts', id: 's1', data: { id: 's1', note: 'Tưới' } },
    { store: 'shifts', id: 's2', data: { id: 's2' } },
    { store: 'meta', id: 'garden', data: { id: 'garden', gardenName: 'Vườn Lan' } }] } });
  await api('POST', '/api/sync/push', { token: A.token, body: { schema: 4, records: [{ store: 'shifts', id: 's2', deleted: true, baseRev: 2 }] } });
  const r = await api('GET', '/api/account/export', { token: A.token });
  assert.match(r.headers.get('content-disposition'), /attachment; filename="nongdan-\d{4}-\d\d-\d\d\.json"/);
  const o = r.body;
  assert.equal(o.app, 'nongdan');
  assert.equal(o.account.phone, A.phone);
  assert.deepEqual(o.stores.shifts.map(s => s.id), ['s1'], 'không có bản đã xoá');
  assert.equal(o.version, 4, 'cùng dạng file sao lưu của app');
  assert.equal(o.settings.gardenName, 'Vườn Lan');
  assert.ok(Array.isArray(o.stores.items) && o.stores.items.length === 0);
  assert.equal(o.settings.id, undefined);
  const z = await api('GET', '/api/account/photos.zip', { token: A.token });
  const buf = Buffer.from(z.body);
  assert.equal(z.headers.get('content-type'), 'application/zip');
  assert.equal(buf.readUInt32LE(0), 0x04034b50);
  assert.ok(buf.includes(Buffer.from('anh1.jpg')) && buf.includes(jpg));
  const acts = (await q('SELECT action FROM audit WHERE user_id = $1', [A.user.id])).rows.map(x => x.action);
  assert.ok(acts.includes('tai-du-lieu') && acts.includes('tai-anh'));
});

test('xoá tài khoản: cần mật khẩu và gõ XOA; xoá hết bản ghi, ảnh, phiên', async () => {
  const gid = (await q('SELECT g.id FROM gardens g JOIN users u ON u.id = g.owner_id WHERE u.phone = $1', [A.phone])).rows[0].id;
  assert.equal((await api('POST', '/api/account/delete', { token: A.token, body: { password: 'matkhau123' } })).status, 400);
  assert.equal((await api('POST', '/api/account/delete', { token: A.token, body: { password: 'sai', confirm: 'XOA' } })).status, 401);
  const r = await api('POST', '/api/account/delete', { token: A.token, body: { password: 'matkhau123', confirm: 'xoa' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.backupDays, 14);
  const count = async (sql, args) => (await q(sql, args)).rows[0].n;
  assert.equal(await count('SELECT count(*)::int AS n FROM users WHERE phone = $1', [A.phone]), 0);
  assert.equal(await count('SELECT count(*)::int AS n FROM sessions s LEFT JOIN users u ON u.id = s.user_id WHERE u.id IS NULL', []), 0);
  for (const t of ['gardens WHERE id', 'records WHERE garden_id', 'history WHERE garden_id', 'photos WHERE garden_id']) assert.equal(await count(`SELECT count(*)::int AS n FROM ${t} = $1`, [gid]), 0, t);
  assert.ok(!(await readdir(process.env.PHOTO_DIR)).includes(gid), 'thư mục ảnh đã xoá');
  assert.equal((await api('GET', '/api/me', { token: A.token })).status, 401);
  assert.equal((await q("SELECT count(*)::int AS n FROM audit WHERE action = 'xoa-tai-khoan' AND user_id IS NULL")).rows[0].n, 1);
  assert.equal((await api('POST', '/api/auth/login', { body: { phone: A.phone, password: 'matkhau123' } })).status, 401);
  assert.equal((await api('GET', '/api/me', { token: B.token })).status, 200, 'tài khoản khác không ảnh hưởng');
});
