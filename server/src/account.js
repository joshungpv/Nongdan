// Tải toàn bộ dữ liệu và xoá tài khoản (Nghị định 356/2025: người dùng lấy được và xoá được dữ liệu của mình).
import { readFile, rm } from 'node:fs/promises';
import { config, STORES } from './config.js';
import { q, tx } from './db.js';
import { Fail, readJson } from './http.js';
import { requireUser, audit } from './auth.js';
import { checkSecret } from './crypto.js';
import { photoFiles, gardenDir } from './photos.js';
import { zip } from './zip.js';

const day = () => new Date().toISOString().slice(0, 10);
const attach = (res, type, name, body) => {
  res.writeHead(200, { 'content-type': type, 'content-length': body.length, 'cache-control': 'no-store', 'content-disposition': `attachment; filename="${name}"` });
  res.end(body);
};

// Cùng dạng với file sao lưu của app (Cài đặt › Sao lưu: app, version, settings, stores), mở lại được bằng app.
// Thêm phần account để người dùng biết tài khoản giữ gì về họ.
export async function exportData(u) {
  const rows = (await q('SELECT store, data FROM records WHERE garden_id = $1 AND NOT deleted ORDER BY store, id', [u.garden_id])).rows;
  const g = (await q('SELECT schema FROM gardens WHERE id = $1', [u.garden_id])).rows[0];
  const stores = Object.fromEntries(STORES.filter(s => s !== 'meta').map(s => [s, []]));
  let settings = {};
  for (const r of rows) {
    if (r.store !== 'meta') stores[r.store].push(r.data);
    else { const { id, ...rest } = r.data || {}; settings = rest; }
  }
  return {
    app: 'nongdan', version: g?.schema || 0, at: new Date().toISOString(), settings, stores,
    account: { phone: u.phone, name: u.name, createdAt: u.created_at, consentAt: u.consent_at }
  };
}

export function accountRoutes(r) {
  r.get('/api/account/export', async (req, res) => {
    const u = await requireUser(req, { anyConsent: true });
    const out = await exportData(u);
    await audit({ query: q }, u.id, 'tai-du-lieu', req);
    attach(res, 'application/json; charset=utf-8', `nongdan-${day()}.json`, Buffer.from(JSON.stringify(out, null, 1)));
  });

  r.get('/api/account/photos.zip', async (req, res) => {
    const u = await requireUser(req, { anyConsent: true });
    const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
    const files = [];
    for (const p of await photoFiles(u.garden_id)) files.push({ name: `${p.id}.${ext[p.mime] || 'jpg'}`, data: await readFile(p.file) });
    await audit({ query: q }, u.id, 'tai-anh', req);
    attach(res, 'application/zip', `nongdan-anh-${day()}.zip`, zip(files));
  });

  // Xoá ngay tài khoản, vườn, mọi bản ghi, bản cũ, ảnh, phiên đăng nhập. Bản sao lưu đêm tự hết sau BACKUP_KEEP_DAYS ngày.
  r.post('/api/account/delete', async req => {
    const u = await requireUser(req, { anyConsent: true });
    const b = await readJson(req);
    if (String(b.confirm || '').trim().toUpperCase() !== 'XOA') throw new Fail(400, 'Gõ XOA để xác nhận');
    if (!await checkSecret(String(b.password || ''), u.pass_hash)) throw new Fail(401, 'Mật khẩu không đúng');
    await tx(async db => {
      await db.query('DELETE FROM audit WHERE user_id = $1', [u.id]);
      await db.query('DELETE FROM users WHERE id = $1', [u.id]); // xoá theo: phiên, vườn, bản ghi, bản cũ, ảnh
      await audit(db, null, 'xoa-tai-khoan', null);
    });
    if (u.garden_id) await rm(gardenDir(u.garden_id), { recursive: true, force: true });
    return { ok: true, backupDays: config.backupDays };
  });
}
