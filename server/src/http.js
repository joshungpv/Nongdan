// Bộ định tuyến nhỏ trên node:http: đọc JSON, trả lỗi bằng chữ dễ hiểu, không lộ lỗi nội bộ.
import { config } from './config.js';

export class Fail extends Error {
  constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; }
}

export function router() {
  const routes = [];
  const add = (method, path, fn) => {
    const names = [];
    const re = new RegExp('^' + path.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '$');
    routes.push({ method, re, names, fn });
  };
  const handle = async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const r = routes.find(x => x.method === req.method && x.re.test(url.pathname));
    if (!r) {
      const other = routes.some(x => x.re.test(url.pathname));
      return send(res, other ? 405 : 404, { error: other ? 'Không hỗ trợ cách gọi này' : 'Không có địa chỉ này' });
    }
    const m = url.pathname.match(r.re);
    req.params = Object.fromEntries(r.names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
    req.query = url.searchParams;
    try {
      const out = await r.fn(req, res);
      if (!res.writableEnded) send(res, 200, out ?? { ok: true });
    } catch (e) {
      if (e instanceof Fail) return send(res, e.status, { error: e.message, ...e.extra });
      if (e?.code === '23505') return send(res, 409, { error: 'Đã có rồi, thử lại' }); // hai yêu cầu cùng lúc
      console.error(new Date().toISOString(), req.method, url.pathname, e.stack || e);
      send(res, 500, { error: 'Máy chủ gặp lỗi. Thử lại sau ít phút.' });
    }
  };
  return { get: (p, f) => add('GET', p, f), post: (p, f) => add('POST', p, f), put: (p, f) => add('PUT', p, f), del: (p, f) => add('DELETE', p, f), handle };
}

export function send(res, status, body) {
  if (res.writableEnded) return;
  const s = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(s) });
  res.end(s);
}

// Đọc thân yêu cầu, có giới hạn cỡ. Quá cỡ thì đọc bỏ phần còn lại (Caddy chặn trên 8 MB) để trả lời được lỗi 413.
export function readBody(req, limit = config.maxBody) {
  return new Promise((ok, bad) => {
    const parts = []; let size = 0, over = Number(req.headers['content-length']) > limit;
    req.on('data', c => {
      size += c.length;
      if (size > limit) over = true;
      if (!over) parts.push(c);
    });
    req.on('end', () => over ? bad(new Fail(413, 'Dữ liệu gửi lên quá lớn')) : ok(Buffer.concat(parts)));
    req.on('error', bad);
  });
}

export async function readJson(req) {
  const b = await readBody(req);
  if (!b.length) return {};
  try { const o = JSON.parse(b.toString('utf8')); if (o && typeof o === 'object') return o; } catch {}
  throw new Fail(400, 'Dữ liệu gửi lên không đọc được');
}

// Địa chỉ người gọi: sau Caddy thì lấy từ X-Forwarded-For (Caddy tự đặt), không thì lấy từ kết nối
export function clientIp(req) {
  const f = config.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return (f || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}
// Chỉ giữ 3 số đầu (IPv4) hay 3 nhóm đầu (IPv6)
export const ipPrefix = ip => ip.includes(':') ? ip.split(':').slice(0, 3).join(':') + '::' : ip.split('.').slice(0, 3).join('.') + '.0';

// Giới hạn số lần gọi trong một khoảng thời gian, giữ trong bộ nhớ
export function limiter(max, ms) {
  const hits = new Map();
  return key => {
    const now = Date.now();
    const h = (hits.get(key) || []).filter(t => now - t < ms);
    if (h.length >= max) { hits.set(key, h); return false; }
    h.push(now); hits.set(key, h);
    if (hits.size > 10000) for (const [k, v] of hits) if (!v.some(t => now - t < ms)) hits.delete(k);
    return true;
  };
}

// Đếm lần hỏng (VD nhập sai mật khẩu) theo khoá trong một khoảng thời gian: full() hỏi đã quá chưa, add() ghi một lần hỏng.
// Lần đúng không bị đếm, nên nhiều người cùng một mạng (wifi hợp tác xã, buổi tập huấn) đăng nhập đúng không chặn nhau.
export function failCounter(max, ms) {
  const hits = new Map();
  const live = key => { const now = Date.now(), h = (hits.get(key) || []).filter(t => now - t < ms); if (h.length) hits.set(key, h); else hits.delete(key); return h; };
  return {
    full: key => live(key).length >= max,
    add: key => {
      const h = live(key); h.push(Date.now()); hits.set(key, h);
      if (hits.size > 10000) for (const k of [...hits.keys()]) live(k);
    }
  };
}

