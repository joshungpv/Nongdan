// Đồng bộ với máy chủ Nongdan khi đã đăng nhập (bản 2.0.0). App ghi vào máy trước, mỗi lần ghi để lại một dòng trong sổ thay đổi (bảng "sync"),
// rồi gửi lên máy chủ khi có mạng và lấy về thay đổi từ máy khác. Hai máy cùng sửa một thứ: bản gửi sau thắng, bản kia máy chủ giữ 30 ngày.
import * as db from './db.js';
import { S, DATA, emit, load, DEFAULTS, save, remove } from './store.js';
import { SCHEMA, upgrade } from './migrate.js';
import { call, info, byWho } from './cloudApi.js';
import { toast } from './ui.js';
import { recNameNow } from './recName.js';
import { fixUseMoves } from './stockFix.js';
const STATE = '~state';
const BATCH = 500;
const WAIT = 2000;
export const OUT_KEY = 'nongdan-out-why';
export const OUT_WHY = 'Máy này đã bị đăng xuất vì mật khẩu vừa đổi ở máy khác hoặc phiên đăng nhập đã hết. Đăng nhập lại để đồng bộ tiếp, sổ trên máy vẫn còn.';
// Phần cài đặt dùng chung giữa các máy của một vườn. Các phần khác (Google Sheets, nhóm, thời tiết) ở riêng từng máy.
export const GARDEN_KEYS = ['gardenName', 'waterEvery', 'lat', 'lon', 'place', 'guideKeys'];
const SYNCED = new Set([...DATA, 'photos']);

let st = { id: STATE, token: '', user: null, lastRev: 0, lastSync: 0 };
const status = { server: false, phase: 'idle', error: '', pending: 0, overwritten: 0, sent: 0, total: 0, got: 0 };
const subs = new Set();
export const onStatus = f => { subs.add(f); return () => subs.delete(f); };
const tell = () => { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };

export const user = () => st.user;
export const loggedIn = () => !!st.token;
export const lastSync = () => st.lastSync;
/** Chữ cho dòng trạng thái khi đang đồng bộ: gửi nhiều thì báo đã gửi bao nhiêu, lấy về nhiều thì báo đã lấy bao nhiêu. */
export function progressText() {
  const f = n => n.toLocaleString('vi-VN');
  if (status.total > 500 && status.sent < status.total) return `Đang gửi lên tài khoản: ${f(status.sent)}/${f(status.total)} thay đổi…`;
  if (status.got > 500) return `Đang lấy về: đã có ${f(status.got)} mục…`;
  return 'Đang đồng bộ tài khoản…';
}
export const getStatus = () => ({ ...status, loggedIn: !!st.token, user: st.user, lastSync: st.lastSync });
const key = (s, r) => `${s}/${r}`;
const garden = (o = S.settings) => Object.fromEntries(GARDEN_KEYS.map(k => [k, o[k] ?? null]));
const saveState = () => db.rawPut(db.SYNC, { ...st });
const entries = async () => (await db.all(db.SYNC)).filter(e => e.id !== STATE);

async function mark(s, r, del = false, snap, base) {
  const e = (await db.get(db.SYNC, key(s, r))) || { id: key(s, r), s, r, rev: null, ver: 0 };
  e.dirty = true; e.del = del; e.ver = (e.ver || 0) + 1;
  if (snap !== undefined) e.snap = snap; if (base) e.base = base;
  await db.rawPut(db.SYNC, e);
}
async function journal(op, s, x) {
  if (!st.token) return;
  if (s === 'meta') {
    if (op === 'put' && x?.id === 'settings') {
      const g = JSON.stringify(garden(x)), e = await db.get(db.SYNC, key('meta', 'garden'));
      if (!e || e.snap !== g) await mark('meta', 'garden', false, g);
    }
  } else if (SYNCED.has(s)) {
    if (op === 'put') await mark(s, x.id);
    else if (op === 'del') await mark(s, x, true);
    else if (op === 'putMany') for (const o of x) await mark(s, o.id);
    else if (op === 'clear') for (const e of await entries()) if (e.s === s && (e.rev != null || e.dirty)) await mark(s, e.r, true);
  } else return;
  later();
}

// ----- Bắt đầu, đăng nhập, đăng xuất -----
export async function init() {
  const saved = await db.get(db.SYNC, STATE);
  if (saved?.token) { st = { ...st, ...saved }; db.setHook(journal); status.server = true; }
  info().then(i => { if (i) { status.server = true; tell(); } });
  window.addEventListener('online', () => later(500)); poll();
  // App bị ẩn (bà con hay khoá máy ngay) thì gửi luôn phần chưa gửi; mở lại thì lấy về thay đổi máy khác ngay (trừ khi vừa đồng bộ chưa tới 3 giây).
  document.addEventListener('visibilitychange', () => {
    if (!st.token) return;
    if (document.visibilityState === 'hidden') { if (timer || status.pending) syncNow().catch(() => {}); }
    else if (Date.now() - st.lastSync > 3e3) later(300);
  });
  window.addEventListener('pagehide', () => { if (st.token && (timer || status.pending)) syncNow().catch(() => {}); });
  if (st.token) { await countPending(); later(800); }
  tell();
}

// Dữ liệu người dùng tự ghi trên máy này (không tính cẩm nang mẫu)
export const localHasData = () => DATA.some(s => s !== 'guide' && S[s]?.length);

/**
 * Sau khi đăng nhập hay tạo tài khoản. mode:
 *  'upload'  đưa dữ liệu trên máy này lên tài khoản (gộp với dữ liệu đã có trên tài khoản)
 *  'replace' bỏ dữ liệu trên máy này, lấy dữ liệu của tài khoản
 */
export async function begin(token, u, mode) {
  await db.rawClear(db.SYNC);
  st = { id: STATE, token, user: u, lastRev: 0, lastSync: 0 };
  await saveState();
  db.setHook(journal);
  if (mode === 'replace') {
    for (const s of SYNCED) await db.rawClear(s);
    await load();
  } else {
    for (const s of DATA) for (const o of S[s]) await mark(s, o.id);
    for (const p of await db.all('photos')) await mark('photos', p.id);
    await mark('meta', 'garden', false, JSON.stringify(garden()), garden()); // bản gốc là cài đặt lúc đăng nhập: gộp vào tài khoản đã có sổ thì giữ tên vườn của tài khoản
  }
  status.server = true;
  await countPending();
  emit(); tell();
  return syncNow();
}

// Thôi đồng bộ trên máy này. wipe: xoá luôn dữ liệu trên máy (dữ liệu trên tài khoản vẫn còn).
export async function logout({ wipe = false, remote = true } = {}) {
  if (remote && st.token) await call('POST', 'auth/logout', { token: st.token }).catch(() => {});
  db.setHook(null);
  clearTimeout(timer);
  await db.rawClear(db.SYNC);
  st = { id: STATE, token: '', user: null, lastRev: 0, lastSync: 0 };
  Object.assign(status, { phase: 'idle', error: '', pending: 0, overwritten: 0 });
  if (wipe) {
    for (const s of SYNCED) await db.rawClear(s);
    await db.rawPut('meta', { ...DEFAULTS, schema: S.settings.schema, id: 'settings' });
    await load();
  }
  emit(); tell();
}
export const setUser = async u => { st.user = u; await saveState(); tell(); };
// Các mục vừa ghi đè bản sửa ở máy khác (mới nhất trước), bỏ khỏi danh sách, lấy các bản cũ máy chủ còn giữ
export const lostList = () => st.lost || [];
export async function dismissLost(store, id) { st.lost = lostList().filter(x => x.store !== store || x.id !== id); await saveState(); tell(); }
export const history = (store, id) => call('GET', `sync/history/${encodeURIComponent(store)}/${encodeURIComponent(id)}`, { token: st.token }).then(r => r.versions || []);
export const token = () => st.token;

let timer = 0, running = null;
function later(ms = WAIT) {
  clearTimeout(timer);
  if (!st.token) return;
  countPending().then(tell);
  timer = setTimeout(() => { syncNow().catch(() => {}); }, ms);
}
export const POLL = { every: 45e3 }; // App đang mở: cứ khoảng 45 giây hỏi máy chủ, để hai người cùng cầm máy thấy phần máy kia vừa ghi
function poll() {
  setTimeout(poll, Math.min(POLL.every, 5e3))?.unref?.();
  if (st.token && document.visibilityState !== 'hidden' && navigator.onLine !== false && !running && Date.now() - st.lastSync >= POLL.every) syncNow().catch(() => {});
}
async function countPending() { status.pending = st.token ? (await entries()).filter(e => e.dirty).length : 0; }

// Có thay đổi mới trong lúc đang gửi thì gửi tiếp ngay sau lần đang chạy, không để nằm chờ tới lần mở app sau
let again = false;
export function syncNow() {
  if (!st.token) return Promise.resolve(false);
  if (running) { again = true; return running; }
  running = run().finally(() => {
    running = null;
    if (again || (status.pending && status.phase === 'ok')) { again = false; later(300); }
  });
  return running;
}

async function run() {
  clearTimeout(timer);
  if (navigator.onLine === false) { status.phase = 'offline'; await countPending(); tell(); return false; }
  status.phase = 'syncing'; status.error = ''; status.sent = 0; status.total = 0; status.got = 0; tell();
  try {
    const over = await push(), mine = await pull();
    await photos();
    st.lastSync = Date.now();
    await saveState();
    status.phase = 'ok';
    status.overwritten = over;
    if (over) {
      const names = (st.lost || []).slice(0, over).map(x => recNameNow(x.store, x.id));
      toast(`${names.length === 1 ? names[0][0].toUpperCase() + names[0].slice(1) : `${over} mục`} vừa được máy khác sửa cùng chỗ. Đã giữ bản của máy này. Bấm nút Tài khoản để xem và lấy lại bản kia.`);
    } else if (mine) { // máy này gửi trước, bản của máy này vừa bị máy khác sửa đè
      const n = mine === 1 ? recNameNow(st.lost[0].store, st.lost[0].id) : `${mine} mục`;
      toast(`${n[0].toUpperCase() + n.slice(1)} vừa bị máy khác${mine === 1 ? byWho((S[st.lost[0].store] || []).find(x => x.id === st.lost[0].id)) : ''} sửa đè cùng chỗ. Đang dùng bản của máy kia. Bấm nút Tài khoản để xem và lấy lại bản của máy này.`);
    }
    return true;
  } catch (e) {
    if (e.status === 401) {
      await logout({ remote: false }); status.phase = 'out'; status.error = OUT_WHY;
      // Nhớ lý do để hộp Đăng nhập nói cho bà con biết vì sao máy này bị đăng xuất (đổi mật khẩu ở máy khác, phiên hết hạn)
      try { localStorage.setItem(OUT_KEY, '1'); } catch { /* trình duyệt chặn bộ nhớ */ }
      toast(OUT_WHY);
    }
    else if (e.body?.needConsent) { status.phase = 'consent'; status.error = e.message; }
    else if (e.body?.needUpdate) { status.phase = 'update'; status.error = 'Máy chủ có dữ liệu từ bản Nongdan mới hơn. Tắt hẳn app rồi mở lại để cập nhật.'; }
    else { status.phase = e.status === 0 ? 'offline' : 'error'; status.error = e.message; }
    return false;
  } finally { await countPending(); tell(); }
}

// Ghi bản đã gộp từ máy chủ vào máy này (không tính là thay đổi mới)
async function keep(store, o) {
  await db.rawPut(store, o);
  const list = S[store], i = list.findIndex(a => a.id === o.id);
  if (i < 0) list.push(o); else list[i] = o;
}

async function push() {
  let over = 0, merged = false;
  const dirty = (await entries()).filter(e => e.dirty && e.s !== 'photos');
  status.total = dirty.length; status.sent = 0;
  for (let i = 0; i < dirty.length; i += BATCH) {
    const part = dirty.slice(i, i + BATCH), recs = [];
    for (const e of part) {
      let data = null;
      if (!e.del) data = e.s === 'meta' ? { id: 'garden', ...garden() } : await db.get(e.s, e.r);
      // base: bản máy này thấy lần cuối, để máy chủ gộp theo từng ô khi máy khác cũng vừa sửa
      recs.push({ store: e.s, id: e.r, data: data || null, deleted: !data, baseRev: e.rev, ...(e.base && (e.rev != null || e.s === 'meta') ? { base: e.base } : {}) });
      e.sent = data && e.s === 'meta' ? JSON.stringify(garden(data)) : undefined;
      e.data = data;
    }
    const r = await call('POST', 'sync/push', { token: st.token, body: { schema: SCHEMA, records: recs } });
    // Nhớ mục vừa ghi đè bản sửa ở máy khác để xem và lấy lại (máy chủ giữ 30 ngày). Tên vườn, cài đặt chung thì không báo.
    const lostNow = r.overwritten.filter((/** @type {any} */ o) => o.store !== 'meta');
    over += lostNow.length;
    for (const o of lostNow) st.lost = [{ store: o.store, id: o.id, at: Date.now() }, ...(st.lost || []).filter(x => x.store !== o.store || x.id !== o.id)].slice(0, 20);
    for (const x of r.saved) {
      const sent = part.find(e => e.s === x.store && e.r === x.id), cur = await db.get(db.SYNC, key(x.store, x.id));
      if (!cur) continue;
      cur.rev = x.rev;
      if (sent.data) cur.base = x.store === 'meta' ? garden(x.data || sent.data) : x.data || sent.data; // cài đặt vườn cũng nhớ bản gốc, hai máy đổi hai ô khác nhau thì gộp lại
      if (cur.ver === sent.ver) {
        cur.dirty = false; if (sent.sent !== undefined) cur.snap = sent.sent;
        if (x.data && DATA.includes(x.store)) { await keep(x.store, x.data); merged = true; } // đã gộp với bản máy khác
        else if (x.data && x.store === 'meta') { Object.assign(S.settings, garden(x.data)); await db.rawPut('meta', { ...S.settings }); cur.snap = JSON.stringify(garden(x.data)); merged = true; }
      }
      await db.rawPut(db.SYNC, cur);
    }
    status.sent += part.length; tell(); // dòng tiến độ khi gửi nhiều
  }
  if (merged) emit();
  return over;
}

async function pull() {
  let changed = false, more = true; const mine = [];
  while (more) {
    const r = await call('GET', `sync/pull?since=${st.lastRev || 0}`, { token: st.token });
    if (r.schema > SCHEMA) throw Object.assign(new Error('cũ'), { body: { needUpdate: true } });
    for (const x of r.records) if (await apply(x, r.schema, mine)) changed = true;
    status.got += r.records.length; if (r.more) tell();
    st.lastRev = r.rev; more = r.more;
    await saveState();
  }
  if (mine.length) { st.lost = [...mine, ...lostList().filter(x => !mine.some(y => y.store === x.store && y.id === x.id))].slice(0, 20); await saveState(); }
  if (changed) { await fixUseMoves(S, { save, remove }); emit(); } // kho: dòng dùng của ca khớp vật tư trong ca
  return mine.length;
}

// Ghi một bản ghi lấy từ máy chủ. Bỏ qua khi máy này đang có bản sửa chưa gửi (bản đó gửi lần sau).
async function apply(x, schema, mine = []) {
  const k = key(x.store, x.id), e = await db.get(db.SYNC, k);
  // Bản máy này đã gửi (rev của nó) vừa bị máy khác sửa đè cùng chỗ: nhớ để báo, bản đó còn trên máy chủ 30 ngày
  if (x.replacedRev != null && e && !e.dirty && e.rev === x.replacedRev && DATA.includes(x.store)) mine.push({ store: x.store, id: x.id, at: Date.now(), mine: true, rev: e.rev });
  if (e?.dirty || (e && e.rev === x.rev)) { if (e && !e.dirty) { e.rev = x.rev; await db.rawPut(db.SYNC, e); } return false; }
  if (x.store === 'meta') {
    if (x.deleted || x.id !== 'garden') return false;
    const g = garden(x.data);
    Object.assign(S.settings, g);
    await db.rawPut('meta', { ...S.settings });
    await db.rawPut(db.SYNC, { id: k, s: 'meta', r: 'garden', rev: x.rev, ver: e?.ver || 0, dirty: false, snap: JSON.stringify(g), base: g });
    return true;
  }
  if (!DATA.includes(x.store)) return false;
  const list = S[x.store];
  if (x.deleted) {
    await db.rawDel(x.store, x.id);
    S[x.store] = list.filter(o => o.id !== x.id);
  } else {
    let o = x.data;
    if (schema < SCHEMA) o = upgrade({ version: schema, stores: { [x.store]: [o] } }, DATA).stores[x.store][0] || o;
    await keep(x.store, o);
  }
  await db.rawPut(db.SYNC, { id: k, s: x.store, r: x.id, rev: x.rev, ver: e?.ver || 0, dirty: false, del: !!x.deleted, ...(x.deleted ? {} : { base: x.data }) });
  return true;
}

// Ảnh: gửi ảnh mới, xoá ảnh đã bỏ, lấy về ảnh máy khác chụp
async function photos() {
  for (const e of (await entries()).filter(x => x.s === 'photos' && x.dirty)) {
    const ver = e.ver;
    if (e.del) await call('DELETE', `photos/${encodeURIComponent(e.r)}`, { token: st.token }).catch(err => { if (err.status !== 404) throw err; });
    else {
      const p = await db.get('photos', e.r);
      if (p?.blob) await call('PUT', `photos/${encodeURIComponent(e.r)}`, { token: st.token, raw: p.blob, type: p.blob.type || 'image/jpeg', timeout: 120000 });
    }
    const cur = await db.get(db.SYNC, e.id);
    if (cur && cur.ver === ver) { cur.dirty = false; cur.rev = 1; await db.rawPut(db.SYNC, cur); }
  }
  const list = (await call('GET', 'photos', { token: st.token })).photos || [];
  let got = 0;
  for (const p of list) {
    if (await db.get('photos', p.id)) continue;
    const e = await db.get(db.SYNC, key('photos', p.id));
    if (e?.dirty) continue;
    const blob = await call('GET', `photos/${encodeURIComponent(p.id)}`, { token: st.token, blob: true, timeout: 120000 });
    await db.rawPut('photos', { id: p.id, blob });
    await db.rawPut(db.SYNC, { id: key('photos', p.id), s: 'photos', r: p.id, rev: 1, ver: 0, dirty: false });
    got++;
  }
  if (got) document.dispatchEvent(new Event('rerender'));
}
