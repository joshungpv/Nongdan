// Hai (hay nhiều) điện thoại cùng một tài khoản, mỗi máy một luồng riêng với app đầy đủ (tests/haiMay/may.js).
// Mặc định dùng máy chủ giả trong bộ nhớ (tests/fakeServer.js). Có NONGDAN_API thì cả hai máy nói chuyện với máy chủ thật,
// như phần "Tài khoản và đồng bộ trên máy chủ thật" trong CI.
import { Worker } from 'node:worker_threads';
import { fakeServer } from './fakeServer.js';

const API = process.env.NONGDAN_API;
const realFetch = globalThis.fetch;

export function mayChu() {
  const srv = API ? null : fakeServer();
  /** Số lần mỗi máy gửi sổ lên (sync/push), để biết máy đã kịp gửi trước khi bị tắt */
  const pushes = {};
  async function answer(ten, url, opt) {
    if (/\/api\/sync\/push$/.test(new URL(url).pathname)) pushes[ten] = (pushes[ten] || 0) + 1;
    if (API) {
      const r = await realFetch(API + '/api/' + url.split('/api/')[1], opt);
      const txt = await r.text();
      try { return { status: r.status, body: JSON.parse(txt) }; } catch { return { status: r.status, html: true }; }
    }
    const r = await srv.fetch(url, opt);
    try { return { status: r.status, body: await r.json() }; } catch { return { status: r.status, html: true }; }
  }
  return { srv, pushes, answer, that: !!API };
}

/** Mở một điện thoại. Trả về { run(fn, arg), tat() } */
export async function mo(ten, may) {
  const wk = new Worker(new URL('./haiMay/may.js', import.meta.url), { workerData: { ten } });
  let n = 0;
  const done = new Map();
  const ready = new Promise((resolve, reject) => {
    wk.on('error', reject);
    wk.on('message', async m => {
      if (m.t === 'ready') resolve();
      if (m.t === 'done') { done.get(m.id)?.(m); done.delete(m.id); }
      if (m.t === 'fetch') { const r = await may.answer(ten, m.url, m.opt); try { wk.postMessage({ t: 'res', id: m.id, ...r }); } catch { /* máy đã tắt */ } }
    });
  });
  await ready;
  const run = (fn, arg) => new Promise((resolve, reject) => {
    const id = ++n;
    done.set(id, m => m.error ? reject(new Error(`[${ten}] ${m.error}`)) : resolve(m.value));
    wk.postMessage({ t: 'run', id, src: fn.toString(), arg });
  });
  // Tắt hẳn app (đóng app, hết pin): luồng dừng ngay, việc đang làm dở bỏ luôn
  const tat = () => wk.terminate();
  return { ten, run, tat };
}

/** Chờ tới khi điều kiện đúng (tối đa ms) */
export async function cho(f, ms = 5000) {
  const end = Date.now() + ms;
  for (;;) {
    const v = await f();
    if (v) return v;
    if (Date.now() > end) return v;
    await new Promise(r => setTimeout(r, 50));
  }
}
