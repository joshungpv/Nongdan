// Tài khoản: tạo, đăng nhập, sai mật khẩu bị khoá, lấy lại bằng mã khôi phục, đổi mật khẩu, các máy đang đăng nhập.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { start, signup, phone, q } from './helper.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

let api, stop;
before(async () => ({ api, stop } = await start()));
after(() => stop());

test('máy chủ sống và cho biết thông tin', async () => {
  assert.deepEqual((await api('GET', '/api/health')).body, { ok: true, version });
  const i = (await api('GET', '/api/info')).body;
  assert.equal(i.allowSignup, true);
  assert.equal(i.consentVer, 1);
  assert.equal((await api('GET', '/api/khong-co')).status, 404);
});

test('tạo tài khoản: cần đồng ý, số điện thoại đúng, mật khẩu đủ dài; chỉ giữ bản băm', async () => {
  const p = phone();
  const bad = async (body, msg) => { const r = await api('POST', '/api/auth/signup', { body: { phone: p, password: 'matkhau123', consent: true, consentVer: 1, ...body } }); assert.equal(r.status, 400); assert.match(r.body.error, msg); };
  await bad({ consent: false }, /Tôi đồng ý/);
  await bad({ phone: '12345' }, /10 số/);
  await bad({ password: 'ngan' }, /8 ký tự/);
  const r = await signup(api, { phone: '+84 ' + p.slice(1) });
  assert.equal(r.user.phone, p, 'số +84 đổi về 0');
  assert.match(r.recoveryCode, /^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  assert.ok(r.token.length > 30);
  const row = (await q('SELECT pass_hash, recovery_hash FROM users WHERE phone = $1', [p])).rows[0];
  assert.ok(row.pass_hash.startsWith('scrypt$') && !row.pass_hash.includes('matkhau123'));
  assert.ok(!(await q('SELECT token_hash FROM sessions')).rows.some(s => s.token_hash === r.token), 'không giữ mã phiên gốc');
  assert.equal((await api('POST', '/api/auth/signup', { body: { phone: p, password: 'matkhau123', consent: true, consentVer: 1 } })).status, 409);
  const me = await api('GET', '/api/me', { token: r.token });
  assert.equal(me.body.user.name, 'Chị Lan');
  assert.deepEqual(me.body.garden, { rev: 0, schema: 0 });
  assert.equal((await api('GET', '/api/me')).status, 401);
  assert.equal((await api('GET', '/api/me', { token: 'sai' })).status, 401);
});

test('đăng nhập, sai 5 lần thì khoá 15 phút, mã khôi phục mở lại', async () => {
  const a = await signup(api);
  const login = (password, ip) => api('POST', '/api/auth/login', { body: { phone: a.phone, password }, ip, headers: { 'x-device': encodeURIComponent('iPhone của Lan') } });
  const ok = await login('matkhau123');
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token && ok.body.token !== a.token);
  const other = await api('POST', '/api/auth/login', { body: { phone: phone(), password: 'matkhau123' } });
  assert.equal(other.status, 401);
  assert.match(other.body.error, /Sai số điện thoại hoặc mật khẩu/, 'không nói số nào có tài khoản');
  for (let i = 0; i < 5; i++) assert.equal((await login('sai-mat-khau')).status, 401);
  const locked = await login('matkhau123');
  assert.equal(locked.status, 429);
  assert.match(locked.body.error, /15 phút/);
  // Lấy lại bằng mã khôi phục
  const wrong = await api('POST', '/api/auth/recover', { body: { phone: a.phone, recoveryCode: 'AAAA-BBBB-CCCC', newPassword: 'matkhaumoi1' } });
  assert.equal(wrong.status, 401);
  const rec = await api('POST', '/api/auth/recover', { body: { phone: a.phone, recoveryCode: a.recoveryCode.toLowerCase().replace(/-/g, ' '), newPassword: 'matkhaumoi1' } });
  assert.equal(rec.status, 200);
  assert.notEqual(rec.body.recoveryCode, a.recoveryCode, 'mã khôi phục mới');
  assert.equal((await api('GET', '/api/me', { token: ok.body.token })).status, 401, 'các máy cũ bị thoát');
  assert.equal((await login('matkhaumoi1')).status, 200);
  assert.equal((await api('POST', '/api/auth/recover', { body: { phone: a.phone, recoveryCode: a.recoveryCode, newPassword: 'matkhaumoi2' } })).status, 401, 'mã cũ hết dùng');
  const acts = (await q('SELECT action, ip_prefix FROM audit WHERE user_id = $1 ORDER BY at', [a.user.id])).rows;
  assert.ok(acts.some(x => x.action === 'lay-lai-mat-khau') && acts.filter(x => x.action === 'dang-nhap-sai').length === 5);
  assert.ok(acts.every(x => /^10\.0\.\d+\.0$/.test(x.ip_prefix)), 'chỉ giữ 3 số đầu của địa chỉ IP');
});

test('cùng một wifi: đăng nhập đúng không bị chặn, nhập sai quá 30 lần mỗi giờ thì chặn', async () => {
  // Buổi tập huấn: 25 người tạo tài khoản và đăng nhập đúng 2 lần, cùng một địa chỉ mạng
  const ip = '172.16.5.5', made = [];
  for (let i = 0; i < 25; i++) {
    const p = phone();
    const r = await api('POST', '/api/auth/signup', { body: { phone: p, password: 'matkhau123', consent: true, consentVer: 1 }, ip });
    assert.equal(r.status, 200, 'tạo tài khoản thứ ' + (i + 1));
    made.push(p);
  }
  for (const p of [...made, ...made]) assert.equal((await api('POST', '/api/auth/login', { body: { phone: p, password: 'matkhau123' }, ip })).status, 200);
  // Dò mật khẩu: lần sai thứ 31 bị chặn, kể cả lần nhập đúng sau đó
  let last;
  for (let i = 0; i < 31; i++) last = await api('POST', '/api/auth/login', { body: { phone: phone(), password: 'x' }, ip: '172.16.9.9' });
  assert.equal(last.status, 429);
  assert.match(last.body.error, /nhập sai quá nhiều lần/);
  assert.equal((await api('POST', '/api/auth/login', { body: { phone: made[0], password: 'matkhau123' }, ip: '172.16.9.9' })).status, 429);
  assert.equal((await api('POST', '/api/auth/login', { body: { phone: made[0], password: 'matkhau123' }, ip })).status, 200, 'mạng khác không bị ảnh hưởng');
});

test('đổi mật khẩu thoát các máy khác; xem và thoát từng máy', async () => {
  const a = await signup(api);
  const b = (await api('POST', '/api/auth/login', { body: { phone: a.phone, password: 'matkhau123' }, headers: { 'x-device': encodeURIComponent('Máy Android') } })).body.token;
  const list = (await api('GET', '/api/auth/sessions', { token: a.token })).body.sessions;
  assert.equal(list.length, 2);
  assert.equal(list.filter(s => s.current).length, 1);
  assert.ok(list.some(s => s.device === 'Máy Android'));
  const other = list.find(s => !s.current);
  assert.equal((await api('DELETE', '/api/auth/sessions/' + other.id, { token: a.token })).status, 200);
  assert.equal((await api('GET', '/api/me', { token: b })).status, 401);
  const c = (await api('POST', '/api/auth/login', { body: { phone: a.phone, password: 'matkhau123' } })).body.token;
  assert.equal((await api('POST', '/api/auth/password', { token: a.token, body: { password: 'sai', newPassword: 'matkhaumoi1' } })).status, 401);
  assert.equal((await api('POST', '/api/auth/password', { token: a.token, body: { password: 'matkhau123', newPassword: 'matkhaumoi1' } })).status, 200);
  assert.equal((await api('GET', '/api/me', { token: c })).status, 401);
  assert.equal((await api('GET', '/api/me', { token: a.token })).status, 200, 'máy đang dùng vẫn đăng nhập');
  assert.equal((await api('POST', '/api/auth/logout', { token: a.token })).status, 200);
  assert.equal((await api('GET', '/api/me', { token: a.token })).status, 401);
});

test('lời đồng ý bản mới: chưa đồng ý thì chưa đồng bộ được', async () => {
  const a = await signup(api);
  await q('UPDATE users SET consent_ver = 0 WHERE id = $1', [a.user.id]);
  const me = await api('GET', '/api/me', { token: a.token });
  assert.equal(me.body.user.needConsent, true);
  const r = await api('GET', '/api/sync/pull', { token: a.token });
  assert.equal(r.status, 403);
  assert.equal(r.body.needConsent, true);
  assert.equal((await api('POST', '/api/consent', { token: a.token, body: { consent: true, consentVer: 1 } })).status, 200);
  assert.equal((await api('GET', '/api/sync/pull', { token: a.token })).status, 200);
});

test('mã khôi phục mới cho người đang đăng nhập: cần mật khẩu, mã cũ hết dùng', async () => {
  const a = await signup(api);
  const bad = await api('POST', '/api/auth/recovery-code', { token: a.token, body: { password: 'sai-mat-khau' } });
  assert.equal(bad.status, 401);
  assert.equal((await api('POST', '/api/auth/recovery-code', { body: { password: 'matkhau123' } })).status, 401, 'phải đăng nhập');
  const r = await api('POST', '/api/auth/recovery-code', { token: a.token, body: { password: 'matkhau123' } });
  assert.equal(r.status, 200);
  assert.match(r.body.recoveryCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.notEqual(r.body.recoveryCode, a.recoveryCode);
  const rec = code => api('POST', '/api/auth/recover', { body: { phone: a.phone, recoveryCode: code, newPassword: 'matkhaumoi1' } });
  assert.equal((await rec(a.recoveryCode)).status, 401, 'mã cũ hết dùng');
  assert.equal((await rec(r.body.recoveryCode)).status, 200, 'mã mới dùng được');
});

test('đặt tên máy sau khi đăng nhập: danh sách Máy đang đăng nhập hiện tên mới (dùng thử 26/12/2026)', async () => {
  const a = await signup(api);
  const b = (await api('POST', '/api/auth/login', { body: { phone: a.phone, password: 'matkhau123' }, headers: { 'x-device': encodeURIComponent('Android · Chrome') } })).body.token;
  await api('GET', '/api/auth/sessions', { token: b, headers: { 'x-device': encodeURIComponent('Máy anh Lộc · Android') } });
  const list = (await api('GET', '/api/auth/sessions', { token: a.token })).body.sessions;
  assert.ok(list.some(s => s.device === 'Máy anh Lộc · Android'), JSON.stringify(list));
  assert.ok(!list.some(s => s.device === 'Android · Chrome'));
});
