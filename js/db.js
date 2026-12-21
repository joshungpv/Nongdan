// Lưu dữ liệu trong IndexedDB của trình duyệt. Có tài khoản thì js/cloud.js đồng bộ thêm lên máy chủ.
// Nếu trình duyệt chặn IndexedDB thì dùng bộ nhớ tạm (mất khi tải lại trang).
export const STORES = ['plots', 'items', 'moves', 'recipes', 'workers', 'shifts', 'payments', 'seasons', 'reminders', 'flowers', 'guide', 'dealers', 'purchases', 'dealerPays', 'plans', 'notes', 'imports', 'groups', 'sales', 'posts', 'photos', 'meta'];
// Bảng riêng của phần đồng bộ (sổ thay đổi, phiên đăng nhập), không nằm trong dữ liệu vườn
export const SYNC = 'sync';
const NAME = 'nongdan';
const VERSION = 9;
let dbp = null;
let onBlocked = () => {}, onOld = () => {};
/** blocked: thẻ khác còn mở bản cũ nên chưa mở được sổ. old: thẻ khác vừa mở bản mới, thẻ này đã nhường sổ. */
export const onDbWait = (blocked, old) => { onBlocked = blocked; onOld = old; };
let mem = null;
export let persistent = true;

function fallback() {
  persistent = false;
  mem = {};
  for (const s of [...STORES, SYNC]) mem[s] = new Map();
}

function open() {
  if (dbp) return dbp;
  dbp = new Promise(res => {
    try {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of [...STORES, SYNC]) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => {
        const d = r.result;
        // Thẻ khác vừa mở bản mới cần đổi cấu trúc: nhường ngay, báo thẻ này tải lại (không ghi gì vào bộ nhớ tạm)
        d.onversionchange = () => { d.close(); onOld(); };
        res(d);
      };
      r.onerror = () => { fallback(); res(null); };
      // Thẻ khác còn mở bản cũ giữ sổ: chờ thẻ đó đóng, không chuyển sang bộ nhớ tạm (hiện màn trống, gõ vào sẽ mất)
      r.onblocked = () => onBlocked();
    } catch (e) { fallback(); res(null); }
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(d => new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const os = t.objectStore(store);
    let out;
    const r = fn(os);
    if (r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}

// Sổ ghi thay đổi: js/cloud.js gắn vào khi đã đăng nhập, để biết bản ghi nào cần gửi lên máy chủ
/** @type {null | ((op: string, s: string, x?: any) => Promise<void>)} */
let hook = null;
export const setHook = f => { hook = f; };
const note = (op, s, x) => hook && s !== SYNC ? hook(op, s, x) : undefined;

export async function all(s) { const d = await open(); return d ? (await tx(s, 'readonly', os => os.getAll())) || [] : [...mem[s].values()].map(o => structuredClone(o)); }
export async function get(s, id) { const d = await open(); if (d) return tx(s, 'readonly', os => os.get(id));
  const o = mem[s].get(id); return o === undefined ? o : structuredClone(o); } // bản sao như IndexedDB, sửa bản đọc ra không đổi bản đã cất
// raw*: ghi mà không vào sổ thay đổi (bản ghi vừa lấy từ máy chủ về)
export async function rawPut(s, o) { const d = await open(); if (!d) { mem[s].set(o.id, structuredClone(o)); return; } return tx(s, 'readwrite', os => os.put(o)); }
export async function rawDel(s, id) { const d = await open(); if (!d) { mem[s].delete(id); return; } return tx(s, 'readwrite', os => os.delete(id)); }
export async function rawClear(s) { const d = await open(); if (!d) { mem[s].clear(); return; } return tx(s, 'readwrite', os => os.clear()); }
export async function put(s, o) { await rawPut(s, o); await note('put', s, o); }
export async function del(s, id) { await rawDel(s, id); await note('del', s, id); }
export async function clear(s) { await note('clear', s); await rawClear(s); }
export async function putMany(s, arr) {
  const d = await open();
  if (!d) { for (const o of arr) mem[s].set(o.id, structuredClone(o)); }
  else await tx(s, 'readwrite', os => { for (const o of arr) os.put(o); });
  await note('putMany', s, arr);
}
export async function ready() { await open(); return persistent; }
