// Chạy máy chủ thật với PostgreSQL thật cho test. Cần PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE
// trỏ tới một cơ sở dữ liệu chỉ dùng để test: mỗi file test xoá sạch rồi tạo lại.
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (!process.env.PGDATABASE || !/test/.test(process.env.PGDATABASE)) throw new Error('Đặt PGDATABASE là cơ sở dữ liệu test (tên có chữ test) trước khi chạy test máy chủ');
process.env.TRUST_PROXY = '1';
process.env.PHOTO_DIR = await mkdtemp(join(tmpdir(), 'nongdan-anh-'));

const { pool, q } = await import('../src/db.js');
const { migrate } = await import('../src/migrate.js');
const { makeApp } = await import('../src/app.js');

export { pool, q };

export async function start() {
  await q('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate(() => {});
  const server = createServer(makeApp());
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  let ip = 0;
  // api(cách gọi, địa chỉ, { token, body, raw, headers }) → { status, body, headers }
  const api = async (method, path, o = {}) => {
    const headers = { 'x-forwarded-for': o.ip || `10.0.${(ip++ % 250)}.1`, ...(o.headers || {}) };
    if (o.token) headers.authorization = 'Bearer ' + o.token;
    let body;
    if (o.raw) body = o.raw;
    else if (o.body !== undefined) { body = JSON.stringify(o.body); headers['content-type'] = 'application/json'; }
    const r = await fetch(base + path, { method, headers, body });
    const type = r.headers.get('content-type') || '';
    const out = type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
    return { status: r.status, body: out, headers: r.headers };
  };
  const stop = async () => { await new Promise(r => server.close(r)); await pool.end(); await rm(process.env.PHOTO_DIR, { recursive: true, force: true }); };
  return { api, stop, base };
}

let n = 0;
export const phone = () => '09' + String(10000000 + (n++) + Math.floor(Math.random() * 1000) * 1000).slice(-8);
export async function signup(api, extra = {}) {
  const p = extra.phone || phone();
  const r = await api('POST', '/api/auth/signup', { body: { phone: p, password: 'matkhau123', name: 'Chị Lan', consent: true, consentVer: 1, ...extra } });
  if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  return { ...r.body, phone: p };
}
