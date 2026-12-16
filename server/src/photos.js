// Ảnh của vườn: lưu ở thư mục PHOTO_DIR/<vườn>/<mã ảnh>, đã thu nhỏ và bỏ vị trí trên điện thoại trước khi gửi.
import { mkdir, writeFile, rename, rm, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from './config.js';
import { q } from './db.js';
import { Fail, readBody } from './http.js';
import { requireUser } from './auth.js';
import { sha256, newId } from './crypto.js';

const MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const okId = id => /^[\w-]{1,64}$/.test(id);
export const gardenDir = gardenId => join(config.photoDir, gardenId);
const fileOf = (gardenId, id) => join(gardenDir(gardenId), id);

export function photoRoutes(r) {
  // Danh sách ảnh đã có trên máy chủ, để app biết còn ảnh nào chưa gửi
  r.get('/api/photos', async req => {
    const u = await requireUser(req);
    const rows = (await q('SELECT id, sha256, size FROM photos WHERE garden_id = $1 ORDER BY created_at', [u.garden_id])).rows;
    return { photos: rows };
  });

  r.put('/api/photos/:id', async req => {
    const u = await requireUser(req);
    const id = req.params.id;
    if (!okId(id)) throw new Fail(400, 'Mã ảnh không đúng');
    const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (!MIME.includes(mime)) throw new Fail(415, 'Chỉ nhận ảnh JPG, PNG, WEBP, GIF');
    const body = await readBody(req, config.maxPhoto);
    if (!body.length) throw new Fail(400, 'Ảnh trống');
    const sum = sha256(body);
    const want = String(req.headers['x-sha256'] || '').toLowerCase();
    if (want && want !== sum) throw new Fail(400, 'Ảnh gửi lên bị hỏng giữa đường, gửi lại');
    const dir = gardenDir(u.garden_id);
    await mkdir(dir, { recursive: true });
    const tmp = join(dir, `.${id}.${newId()}`);
    await writeFile(tmp, body);
    await rename(tmp, fileOf(u.garden_id, id));
    await q(`INSERT INTO photos (garden_id, id, sha256, size, mime) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (garden_id, id) DO UPDATE SET sha256 = EXCLUDED.sha256, size = EXCLUDED.size, mime = EXCLUDED.mime`, [u.garden_id, id, sum, body.length, mime]);
    return { id, sha256: sum, size: body.length };
  });

  r.get('/api/photos/:id', async (req, res) => {
    const u = await requireUser(req);
    if (!okId(req.params.id)) throw new Fail(400, 'Mã ảnh không đúng');
    const p = (await q('SELECT mime, size FROM photos WHERE garden_id = $1 AND id = $2', [u.garden_id, req.params.id])).rows[0];
    if (!p) throw new Fail(404, 'Không có ảnh này');
    let body;
    try { body = await readFile(fileOf(u.garden_id, req.params.id)); } catch { throw new Fail(404, 'Không có ảnh này'); }
    res.writeHead(200, { 'content-type': p.mime, 'content-length': body.length, 'cache-control': 'private, max-age=31536000, immutable' });
    res.end(body);
  });

  r.del('/api/photos/:id', async req => {
    const u = await requireUser(req);
    if (!okId(req.params.id)) throw new Fail(400, 'Mã ảnh không đúng');
    await q('DELETE FROM photos WHERE garden_id = $1 AND id = $2', [u.garden_id, req.params.id]);
    await rm(fileOf(u.garden_id, req.params.id), { force: true });
    return { ok: true };
  });
}

export async function photoFiles(gardenId) {
  const rows = (await q('SELECT id, mime FROM photos WHERE garden_id = $1 ORDER BY created_at', [gardenId])).rows;
  const out = [];
  for (const p of rows) {
    try { const f = fileOf(gardenId, p.id); await stat(f); out.push({ id: p.id, mime: p.mime, file: f }); } catch {}
  }
  return out;
}
