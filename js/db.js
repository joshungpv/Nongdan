// Lưu dữ liệu trong IndexedDB của trình duyệt. Không có máy chủ.
// Nếu trình duyệt chặn IndexedDB thì dùng bộ nhớ tạm (mất khi tải lại trang).
export const STORES = ['plots', 'items', 'moves', 'recipes', 'workers', 'shifts', 'payments', 'seasons', 'reminders', 'flowers', 'guide', 'dealers', 'purchases', 'dealerPays', 'plans', 'notes', 'imports', 'groups', 'sales', 'photos', 'meta'];
const NAME = 'nongdan';
const VERSION = 7;
let dbp = null;
let mem = null;
export let persistent = true;

function fallback() {
  persistent = false;
  mem = {};
  for (const s of STORES) mem[s] = new Map();
}

function open() {
  if (dbp) return dbp;
  dbp = new Promise(res => {
    try {
      const r = indexedDB.open(NAME, VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => { fallback(); res(null); };
      r.onblocked = () => { fallback(); res(null); };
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

export async function all(s) { const d = await open(); return d ? (await tx(s, 'readonly', os => os.getAll())) || [] : [...mem[s].values()]; }
export async function get(s, id) { const d = await open(); return d ? tx(s, 'readonly', os => os.get(id)) : mem[s].get(id); }
export async function put(s, o) { const d = await open(); if (!d) { mem[s].set(o.id, structuredClone(o)); return; } return tx(s, 'readwrite', os => os.put(o)); }
export async function del(s, id) { const d = await open(); if (!d) { mem[s].delete(id); return; } return tx(s, 'readwrite', os => os.delete(id)); }
export async function clear(s) { const d = await open(); if (!d) { mem[s].clear(); return; } return tx(s, 'readwrite', os => os.clear()); }
export async function putMany(s, arr) {
  const d = await open();
  if (!d) { for (const o of arr) mem[s].set(o.id, structuredClone(o)); return; }
  return tx(s, 'readwrite', os => { for (const o of arr) os.put(o); });
}
export async function ready() { await open(); return persistent; }
