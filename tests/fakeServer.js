// Máy chủ Nongdan giả, chạy trong bộ nhớ, để thử phần đồng bộ của app trong jsdom.
// Cùng luật với server/src/sync.js: số thứ tự rev tăng dần, bản gửi sau thắng, báo lại bản bị ghi đè.
// Máy chủ thật được thử riêng trong server/tests và bằng Playwright trên bộ Docker Compose.

import { merge3, sameRecord } from '../server/src/merge.js';

export function fakeServer() {
  const srv = {
    on: true, // false: như trang GitHub Pages, không có máy chủ
    users: new Map(), tokens: new Map(),
    rev: 0, schema: 0, records: new Map(), photos: new Map(), hist: new Map(),
    calls: [], fail: null,
    // Máy khác gửi một bản ghi lên
    other(store, id, data, deleted = false) {
      srv.rev++;
      srv.records.set(`${store}/${id}`, { store, id, data: deleted ? null : data, deleted, rev: srv.rev });
    },
    get: (store, id) => srv.records.get(`${store}/${id}`)
  };
  const user = h => srv.tokens.get(String(h.authorization || '').replace('Bearer ', ''));
  const ok = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, blob: async () => body });
  const err = (status, error, extra = {}) => ok({ error, ...extra }, status);
  let n = 0;
  const session = u => { const t = 'tk' + (++n); srv.tokens.set(t, u); return t; };
  const pub = u => ({ id: u.phone, phone: u.phone, name: u.name, consentVer: u.consentVer, needConsent: u.consentVer < 1 });

  srv.fetch = async (url, opt = {}) => {
    const u = new URL(String(url));
    const i = u.pathname.indexOf('/api/');
    if (i < 0) throw new Error('không phải máy chủ Nongdan');
    const path = u.pathname.slice(i + 5), method = opt.method || 'GET', h = opt.headers || {};
    srv.calls.push(`${method} ${path}`);
    if (!srv.on) return { ok: false, status: 404, json: async () => { throw new Error('html'); } };
    if (srv.fail) { const f = srv.fail; srv.fail = null; return err(f.status, f.error, f.extra); }
    const body = typeof opt.body === 'string' ? JSON.parse(opt.body) : opt.body;
    if (path === 'info') return ok({ name: 'Nongdan', version: '2.0.0', allowSignup: true, consentVer: 1, dataContact: 'Zalo 0900000000', dataLocation: 'Hà Nội', backupDays: 14 });
    if (path === 'auth/signup') {
      if (srv.users.has(body.phone)) return err(409, 'Số điện thoại này đã có tài khoản');
      if (body.consent !== true) return err(400, 'Cần đọc và đánh dấu Tôi đồng ý');
      const usr = { phone: body.phone, name: body.name, pass: body.password, consentVer: 1, code: 'ABCD-EFGH-JKMN' };
      srv.users.set(body.phone, usr);
      return ok({ token: session(usr), user: pub(usr), recoveryCode: usr.code });
    }
    if (path === 'auth/login') {
      const usr = srv.users.get(body.phone);
      if (!usr || usr.pass !== body.password) return err(401, 'Sai số điện thoại hoặc mật khẩu');
      return ok({ token: session(usr), user: pub(usr) });
    }
    if (path === 'auth/recover') {
      const usr = srv.users.get(body.phone);
      if (!usr || usr.code !== body.recoveryCode) return err(401, 'Mã khôi phục không đúng');
      // Như máy chủ thật: đổi mật khẩu, mã khôi phục mới, thoát mọi máy, mở phiên mới
      usr.pass = body.newPassword; usr.code = 'MOI2-KHOI-PHUC';
      for (const [t, x] of srv.tokens) if (x === usr) srv.tokens.delete(t);
      return ok({ token: session(usr), user: pub(usr), recoveryCode: usr.code });
    }
    const me = user(h);
    if (!me) return err(401, 'Cần đăng nhập');
    if (path === 'auth/logout') { srv.tokens.delete(String(h.authorization).slice(7)); return ok({ ok: true }); }
    if (path === 'consent') { me.consentVer = 1; return ok({ ok: true }); }
    if (me.consentVer < 1) return err(403, 'Cần đồng ý', { needConsent: true });
    if (path === 'auth/password') {
      if (body.password !== me.pass) return err(401, 'Mật khẩu cũ không đúng');
      if (String(body.newPassword || '').length < 8) return err(400, 'Mật khẩu cần ít nhất 8 ký tự');
      me.pass = body.newPassword;
      // Như máy chủ thật: đổi mật khẩu thì thoát mọi máy khác, giữ máy đang đổi
      const mine = String(h.authorization).slice(7);
      for (const [t, x] of srv.tokens) if (x === me && t !== mine) srv.tokens.delete(t);
      return ok({ ok: true });
    }
    if (path === 'auth/recovery-code') {
      if (body.password !== me.pass) return err(401, 'Mật khẩu không đúng');
      me.code = 'NEWC-ODE2-3456'; return ok({ recoveryCode: me.code });
    }
    if (path === 'auth/sessions' && method === 'GET') {
      const mine = String(h.authorization).slice(7);
      return ok({ sessions: [...srv.tokens].filter(([, x]) => x === me).map(([t]) => ({ id: 's-' + t, device: t === mine ? 'Android · Chrome' : 'iPhone · Safari', createdAt: '2026-12-16T01:00:00Z', lastUsedAt: '2026-12-16T02:00:00Z', current: t === mine })) });
    }
    const sm = path.match(/^auth\/sessions\/s-(.+)$/);
    if (sm && method === 'DELETE') { srv.tokens.delete(decodeURIComponent(sm[1])); return ok({ ok: true }); }
    if (path === 'account/export') {
      const stores = {}; let settings = {};
      for (const r of srv.records.values()) if (!r.deleted) { if (r.store === 'meta') { const { id, ...x } = r.data; settings = x; } else (stores[r.store] ||= []).push(r.data); }
      return ok(new Blob([JSON.stringify({ app: 'nongdan', version: srv.schema, at: '', settings, stores, account: { phone: me.phone } })], { type: 'application/json' }));
    }
    if (path === 'account/photos.zip') return ok(new Blob(['PK'], { type: 'application/zip' }));
    if (path === 'account/delete') {
      if (body.confirm !== 'XOA') return err(400, 'Gõ XOA để xác nhận');
      if (body.password !== me.pass) return err(401, 'Mật khẩu không đúng');
      srv.users.delete(me.phone); for (const [t, x] of srv.tokens) if (x === me) srv.tokens.delete(t);
      srv.records.clear(); srv.photos.clear(); srv.deleted = true;
      return ok({ ok: true, backupDays: 14 });
    }
    if (path === 'me') return ok({ user: pub(me), garden: { rev: srv.rev, schema: srv.schema } });
    if (path === 'sync/push') {
      if (body.schema < srv.schema) return err(409, 'App cũ', { needUpdate: true });
      const saved = [], overwritten = [];
      for (const x of body.records) {
        const k = `${x.store}/${x.id}`, cur = srv.records.get(k);
        let merged = null, replaced = null;
        if (cur && x.baseRev !== cur.rev) {
          srv.hist.set(k, [{ data: structuredClone(cur.data), deleted: cur.deleted, rev: cur.rev }, ...(srv.hist.get(k) || [])]);
          let lost = !(cur.deleted && x.deleted) && !(x.data && cur.data && !cur.deleted && sameRecord(x.data, cur.data));
          if (x.base && x.data && cur.data && !cur.deleted) { const m = merge3(x.base, x.data, cur.data); merged = x.data = m.data; lost = m.clash; }
          if (lost) { overwritten.push({ store: x.store, id: x.id }); replaced = cur.rev; }
        }
        if (!cur && x.deleted) { saved.push({ store: x.store, id: x.id, rev: null }); continue; }
        srv.rev++;
        srv.records.set(k, { store: x.store, id: x.id, data: x.deleted ? null : structuredClone(x.data), deleted: !!x.deleted, rev: srv.rev, replacedRev: replaced });
        saved.push(merged ? { store: x.store, id: x.id, rev: srv.rev, data: structuredClone(merged) } : { store: x.store, id: x.id, rev: srv.rev });
      }
      srv.schema = Math.max(srv.schema, body.schema);
      return ok({ saved, overwritten, rev: srv.rev });
    }
    const hm = path.match(/^sync\/history\/([^/]+)\/(.+)$/);
    if (hm) return ok({ versions: structuredClone(srv.hist.get(`${decodeURIComponent(hm[1])}/${decodeURIComponent(hm[2])}`) || []) });
    if (path === 'sync/pull') {
      const since = +u.searchParams.get('since') || 0, limit = 3;
      const all = [...srv.records.values()].filter(r => r.rev > since).sort((a, b) => a.rev - b.rev);
      const records = all.slice(0, limit), more = all.length > limit;
      return ok({ records: structuredClone(records), rev: more ? records.at(-1).rev : srv.rev, more, schema: srv.schema });
    }
    if (path === 'photos') return ok({ photos: [...srv.photos.keys()].map(id => ({ id })) });
    const pm = path.match(/^photos\/(.+)$/);
    if (pm) {
      const id = decodeURIComponent(pm[1]);
      if (method === 'PUT') { srv.photos.set(id, opt.body); return ok({ id }); }
      if (method === 'DELETE') return srv.photos.delete(id) ? ok({ ok: true }) : err(404, 'Không có ảnh');
      return srv.photos.has(id) ? ok(srv.photos.get(id)) : err(404, 'Không có ảnh');
    }
    return err(404, 'Không có');
  };
  return srv;
}
