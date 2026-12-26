// Tài khoản: tạo, đăng nhập, thoát, đổi mật khẩu, lấy lại bằng mã khôi phục, các máy đang đăng nhập, lời đồng ý.
import { config } from './config.js';
import { q, tx } from './db.js';
import { Fail, readJson, clientIp, ipPrefix, limiter, failCounter } from './http.js';
import { hashSecret, checkSecret, sha256, newToken, newId, newRecovery, cleanRecovery } from './crypto.js';

// Mỗi địa chỉ mạng: nhập sai (đăng nhập, mã khôi phục) tối đa config.authFailsPerHour lần mỗi giờ; tạo tài khoản tối đa
// config.signupsPerHour lần mỗi giờ. Lần đăng nhập đúng không tính, để cả lớp tập huấn chung một wifi vẫn đăng nhập được.
const failsIp = failCounter(config.authFailsPerHour, 3600e3);
const signupIp = limiter(config.signupsPerHour, 3600e3);
const MAX_FAILED = 5, LOCK_MIN = 15;
const DUMMY = await hashSecret('khong-co-tai-khoan');

export function normPhone(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length === 11) d = '0' + d.slice(2);
  if (!/^0\d{9}$/.test(d)) throw new Fail(400, 'Số điện thoại cần đủ 10 số, VD 0912345678');
  return d;
}
function checkPass(p) {
  p = String(p || '');
  if (p.length < 8) throw new Fail(400, 'Mật khẩu cần ít nhất 8 ký tự');
  if (p.length > 200) throw new Fail(400, 'Mật khẩu dài quá');
  return p;
}
const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
// Tên máy app gửi trong X-Device, đã mã hoá bằng encodeURIComponent (tiêu đề chỉ nhận chữ không dấu)
const device = req => { const v = String(req.headers['x-device'] || ''); let d = v; try { d = decodeURIComponent(v); } catch {} return cleanName(d).slice(0, 60); };

export async function audit(db, userId, action, req) {
  await db.query('INSERT INTO audit (user_id, action, ip_prefix) VALUES ($1, $2, $3)', [userId, action, req ? ipPrefix(clientIp(req)) : '']);
}

// Mạng này đã nhập sai quá nhiều: chặn cả lần nhập đúng một lúc, để không dò được mật khẩu
function guard(req) {
  if (failsIp.full(clientIp(req))) throw new Fail(429, 'Mạng này đã nhập sai quá nhiều lần. Chờ một giờ rồi thử lại, hoặc dùng mạng khác.');
}
const wrong = (req, msg) => { failsIp.add(clientIp(req)); return new Fail(401, msg); };

async function newSession(db, userId, req) {
  const token = newToken(), id = newId();
  await db.query('INSERT INTO sessions (id, token_hash, user_id, device) VALUES ($1, $2, $3, $4)', [id, sha256(token), userId, device(req)]);
  return token;
}

export const publicUser = u => ({ id: u.id, phone: u.phone, name: u.name, consentVer: u.consent_ver, needConsent: u.consent_ver < config.consentVer, createdAt: u.created_at });

// Người đang đăng nhập (theo mã phiên). opts.anyConsent: cho qua khi chưa đồng ý bản lời mới
export async function requireUser(req, opts = {}) {
  const m = String(req.headers.authorization || '').match(/^Bearer\s+(\S+)$/);
  if (!m) throw new Fail(401, 'Cần đăng nhập');
  const r = await q(`SELECT s.id AS sid, s.last_used_at, s.device AS sdevice, u.*, g.id AS garden_id FROM sessions s JOIN users u ON u.id = s.user_id
    LEFT JOIN gardens g ON g.owner_id = u.id WHERE s.token_hash = $1`, [sha256(m[1])]);
  const u = r.rows[0];
  if (!u || Date.now() - new Date(u.last_used_at) > config.sessionDays * 864e5) throw new Fail(401, 'Phiên đăng nhập đã hết. Đăng nhập lại.');
  if (Date.now() - new Date(u.last_used_at) > 3600e3) await q('UPDATE sessions SET last_used_at = now() WHERE id = $1', [u.sid]);
  // Người dùng đặt tên máy sau khi đăng nhập (VD "Máy anh Lộc"): cập nhật tên phiên cho danh sách Máy đang đăng nhập
  const dv = device(req);
  if (dv && dv !== u.sdevice) await q('UPDATE sessions SET device = $2 WHERE id = $1', [u.sid, dv]);
  if (!opts.anyConsent && u.consent_ver < config.consentVer) throw new Fail(403, 'Cần đọc và đồng ý lại cách lưu dữ liệu', { needConsent: true });
  return u;
}

export function authRoutes(r) {
  r.post('/api/auth/signup', async req => {
    if (!signupIp(clientIp(req))) throw new Fail(429, 'Mạng này đã tạo nhiều tài khoản trong một giờ. Chờ một lúc rồi thử lại, hoặc nhờ người quản lý máy chủ tạo giúp.');
    if (!config.allowSignup) throw new Fail(403, 'Máy chủ này chưa cho tự tạo tài khoản. Nhờ người quản lý máy chủ tạo giúp.');
    const b = await readJson(req);
    const phone = normPhone(b.phone), pass = checkPass(b.password);
    if (b.consent !== true || Number(b.consentVer) !== config.consentVer) throw new Fail(400, 'Cần đọc và đánh dấu Tôi đồng ý', { needConsent: true });
    return createAccount({ phone, pass, name: b.name, req });
  });

  r.post('/api/auth/login', async req => {
    guard(req);
    const b = await readJson(req);
    const phone = normPhone(b.phone), pass = String(b.password || '');
    const u = (await q('SELECT * FROM users WHERE phone = $1', [phone])).rows[0];
    if (!u) { await checkSecret(pass, DUMMY); throw wrong(req, 'Sai số điện thoại hoặc mật khẩu'); }
    if (u.locked_until && new Date(u.locked_until) > new Date()) throw new Fail(429, `Sai nhiều lần. Chờ ${LOCK_MIN} phút rồi thử lại, hoặc dùng mã khôi phục.`);
    if (!await checkSecret(pass, u.pass_hash)) {
      const failed = u.failed + 1;
      await q('UPDATE users SET failed = $2, locked_until = $3 WHERE id = $1', [u.id, failed >= MAX_FAILED ? 0 : failed, failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MIN * 60e3) : null]);
      await audit({ query: q }, u.id, 'dang-nhap-sai', req);
      throw wrong(req, 'Sai số điện thoại hoặc mật khẩu');
    }
    return tx(async db => {
      await db.query('UPDATE users SET failed = 0, locked_until = NULL WHERE id = $1', [u.id]);
      const token = await newSession(db, u.id, req);
      await audit(db, u.id, 'dang-nhap', req);
      return { token, user: publicUser(u) };
    });
  });

  r.post('/api/auth/recover', async req => {
    guard(req);
    const b = await readJson(req);
    const phone = normPhone(b.phone), pass = checkPass(b.newPassword);
    const u = (await q('SELECT * FROM users WHERE phone = $1', [phone])).rows[0];
    const ok = u ? await checkSecret(cleanRecovery(b.recoveryCode), u.recovery_hash) : await checkSecret('x', DUMMY) && false;
    if (!ok) throw wrong(req, 'Mã khôi phục không đúng');
    const code = newRecovery();
    return tx(async db => {
      await db.query('UPDATE users SET pass_hash = $2, recovery_hash = $3, failed = 0, locked_until = NULL WHERE id = $1', [u.id, await hashSecret(pass), await hashSecret(cleanRecovery(code))]);
      await db.query('DELETE FROM sessions WHERE user_id = $1', [u.id]);
      const token = await newSession(db, u.id, req);
      await audit(db, u.id, 'lay-lai-mat-khau', req);
      return { token, user: publicUser(u), recoveryCode: code };
    });
  });

  r.post('/api/auth/logout', async req => {
    const u = await requireUser(req, { anyConsent: true });
    await q('DELETE FROM sessions WHERE id = $1', [u.sid]);
    return { ok: true };
  });

  r.post('/api/auth/password', async req => {
    const u = await requireUser(req, { anyConsent: true });
    const b = await readJson(req);
    const pass = checkPass(b.newPassword);
    if (!await checkSecret(String(b.password || ''), u.pass_hash)) throw new Fail(401, 'Mật khẩu cũ không đúng');
    await tx(async db => {
      await db.query('UPDATE users SET pass_hash = $2 WHERE id = $1', [u.id, await hashSecret(pass)]);
      await db.query('DELETE FROM sessions WHERE user_id = $1 AND id <> $2', [u.id, u.sid]); // thoát mọi máy khác
      await audit(db, u.id, 'doi-mat-khau', req);
    });
    return { ok: true };
  });

  // Mã khôi phục mới cho người đang đăng nhập (lỡ chưa chép mã lúc tạo tài khoản). Cần mật khẩu; mã cũ hết dùng được.
  r.post('/api/auth/recovery-code', async req => {
    guard(req);
    const u = await requireUser(req, { anyConsent: true });
    const b = await readJson(req);
    if (!await checkSecret(String(b.password || ''), u.pass_hash)) throw wrong(req, 'Mật khẩu không đúng');
    const code = newRecovery();
    await q('UPDATE users SET recovery_hash = $2 WHERE id = $1', [u.id, await hashSecret(cleanRecovery(code))]);
    await audit({ query: q }, u.id, 'ma-khoi-phuc-moi', req);
    return { recoveryCode: code };
  });

  r.get('/api/auth/sessions', async req => {
    const u = await requireUser(req, { anyConsent: true });
    const rows = (await q('SELECT id, device, created_at, last_used_at FROM sessions WHERE user_id = $1 ORDER BY last_used_at DESC', [u.id])).rows;
    return { sessions: rows.map(s => ({ id: s.id, device: s.device, createdAt: s.created_at, lastUsedAt: s.last_used_at, current: s.id === u.sid })) };
  });

  r.del('/api/auth/sessions/:id', async req => {
    const u = await requireUser(req, { anyConsent: true });
    await q('DELETE FROM sessions WHERE user_id = $1 AND id = $2', [u.id, req.params.id]);
    return { ok: true };
  });

  r.get('/api/me', async req => {
    const u = await requireUser(req, { anyConsent: true });
    const g = (await q('SELECT rev, schema FROM gardens WHERE id = $1', [u.garden_id])).rows[0];
    return { user: publicUser(u), garden: { rev: g.rev, schema: g.schema } };
  });

  r.post('/api/consent', async req => {
    const u = await requireUser(req, { anyConsent: true });
    const b = await readJson(req);
    if (b.consent !== true || Number(b.consentVer) !== config.consentVer) throw new Fail(400, 'Cần đánh dấu Tôi đồng ý');
    await q('UPDATE users SET consent_at = now(), consent_ver = $2 WHERE id = $1', [u.id, config.consentVer]);
    await audit({ query: q }, u.id, 'dong-y-' + config.consentVer, req);
    return { ok: true };
  });
}

// Tạo tài khoản kèm vườn trống. Dùng ở trang tạo tài khoản và lệnh cli.js của người quản trị.
export async function createAccount({ phone, pass, name, req, consentAt = new Date() }) {
  const code = newRecovery();
  const [ph, rh] = await Promise.all([hashSecret(pass), hashSecret(cleanRecovery(code))]);
  return tx(async db => {
    const dup = await db.query('SELECT 1 FROM users WHERE phone = $1', [phone]);
    if (dup.rowCount) throw new Fail(409, 'Số điện thoại này đã có tài khoản. Bấm Đăng nhập.');
    const u = (await db.query(`INSERT INTO users (phone, name, pass_hash, recovery_hash, consent_at, consent_ver)
      VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`, [phone, cleanName(name), ph, rh, consentAt, config.consentVer])).rows[0];
    await db.query('INSERT INTO gardens (owner_id) VALUES ($1)', [u.id]);
    const token = req ? await newSession(db, u.id, req) : null;
    await audit(db, u.id, 'tao-tai-khoan', req);
    return { token, user: publicUser(u), recoveryCode: code };
  });
}
