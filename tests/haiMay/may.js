// Một "điện thoại" chạy trong luồng riêng (worker_threads): app Nongdan đầy đủ trong jsdom, sổ riêng, bộ nhớ riêng.
// Mọi lời gọi máy chủ (đường dẫn api/) được chuyển về luồng chính, nơi có máy chủ giả hoặc máy chủ thật.
// Luồng chính gửi một hàm để chạy trong máy này: ({ env, S, store, cloud, call, imp, tick, mang, an }, arg) => ...
import { parentPort, workerData } from 'node:worker_threads';
import { setup } from '../env.js';

let n = 0, net = true;
const waiting = new Map();
parentPort.on('message', m => {
  if (m.t === 'res') { waiting.get(m.id)?.(m); waiting.delete(m.id); }
  if (m.t === 'run') runIt(m);
});
// Mất mạng thì fetch ném lỗi như trình duyệt thật
const api = (url, o = {}) => {
  if (!net) return Promise.reject(new TypeError('Failed to fetch'));
  const id = ++n;
  return new Promise(resolve => {
    waiting.set(id, r => resolve({ ok: r.status < 400, status: r.status, json: async () => { if (r.html) throw new Error('html'); return r.body; }, blob: async () => new Blob([JSON.stringify(r.body)]) }));
    parentPort.postMessage({ t: 'fetch', id, url: String(url), opt: { method: o.method || 'GET', headers: o.headers || {}, body: typeof o.body === 'string' ? o.body : undefined } });
  });
};

const env = await setup({ api });
const cloud = await import('../../js/cloud.js');
const { call } = await import('../../js/cloudApi.js');
const { w } = env;
// Bật, tắt mạng: navigator.onLine, sự kiện online, và fetch
function mang(on) {
  net = on;
  for (const x of [w.navigator, globalThis.navigator]) Object.defineProperty(x, 'onLine', { get: () => on, configurable: true });
  if (on) w.dispatchEvent(new w.Event('online'));
}
// Khoá máy, chuyển app: trang bị ẩn
function an() {
  Object.defineProperty(w.document, 'visibilityState', { get: () => 'hidden', configurable: true });
  w.document.dispatchEvent(new w.Event('visibilitychange'));
}
const imp = p => import(new URL(`../../js/${p}`, import.meta.url));
const ctx = { env, S: env.S, store: env.store, cloud, call, imp, tick: env.tick, mang, an, ten: workerData.ten };

async function runIt({ id, src, arg }) {
  try {
    const fn = (0, eval)(`(${src})`);
    const value = await fn(ctx, arg);
    parentPort.postMessage({ t: 'done', id, value: value === undefined ? null : structuredClone(value) });
  } catch (e) {
    parentPort.postMessage({ t: 'done', id, error: String(e && e.stack || e) });
  }
}
parentPort.postMessage({ t: 'ready' });
