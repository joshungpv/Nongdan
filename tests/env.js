// Môi trường thử chạy app trong Node bằng jsdom.
// db.js tự dùng bộ nhớ tạm khi không có IndexedDB, nên mỗi file test bắt đầu với vườn trống.
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);

export async function setup(opt = {}) {
  // Máy chủ Nongdan (bản 2.0.0) ở đường dẫn api/: mặc định không có, như trên GitHub Pages.
  // Test tài khoản truyền opt.api là máy chủ giả (tests/fakeServer.js).
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, o) => String(url).includes('/api/')
    ? (opt.api ? opt.api(url, o) : Promise.resolve({ ok: false, status: 404, json: async () => { throw new Error('html'); } }))
    : realFetch(url, o);
  const html = fs.readFileSync(new URL('index.html', root), 'utf8').replace(/<script type="module".*<\/script>/, '');
  const dom = new JSDOM(html, { url: 'https://example.test/Nongdan/', pretendToBeVisual: true });
  const w = dom.window;
  for (const k of ['window', 'document', 'location', 'HTMLElement', 'Event', 'Image', 'DOMParser']) {
    try { globalThis[k] = w[k] ?? globalThis[k]; } catch { /* một số biến toàn cục chỉ đọc */ }
  }
  Object.defineProperty(globalThis, 'localStorage', { value: w.localStorage, configurable: true, writable: true });
  globalThis.requestAnimationFrame = f => setTimeout(f, 0);
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { const was = this.open; this.open = false; if (was) this.dispatchEvent(new w.Event('close')); };
  w.scrollTo = () => {};
  for (const u of [w.URL, globalThis.URL]) { u.createObjectURL = () => 'blob:x'; u.revokeObjectURL = () => {}; }
  // Chép và chia sẻ: ghi lại để test kiểm. Đổi canFiles/hasShare để thử máy không chia sẻ được ảnh.
  const shared = { copied: null, data: null, canFiles: true, hasShare: true };
  const nav = {
    clipboard: { writeText: t => { shared.copied = t; return Promise.resolve(); } },
    onLine: true,
    storage: {},
    share: d => { shared.data = d; return Promise.resolve(); },
    canShare: d => shared.canFiles || !d.files,
  };
  for (const target of [w.navigator, globalThis.navigator]) {
    for (const [k, v] of Object.entries(nav)) {
      try {
        Object.defineProperty(target, k, { get: () => (k === 'share' && !shared.hasShare) ? undefined : v, configurable: true });
      } catch { /* bỏ qua */ }
    }
  }

  const errors = [];
  process.on('unhandledRejection', e => errors.push(String(e && e.stack || e)));

  const store = await import('../js/store.js');
  await import('../js/app.js');
  const tick = (n = 60) => new Promise(r => setTimeout(r, n));
  await tick();
  const $ = s => w.document.querySelector(s);
  const $$ = s => [...w.document.querySelectorAll(s)];
  const text = el => (el?.textContent || '').replace(/\s+/g, ' ');
  const view = () => text($('#view'));
  const go = async h => { w.location.hash = h; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await tick(); };
  const fire = (el, type = 'input') => el.dispatchEvent(new w.Event(type, { bubbles: true }));
  const set = (el, value, type = 'input') => { el.value = value; fire(el, type); if (type === 'input') fire(el, 'change'); };
  const fixture = name => fs.readFileSync(new URL(`tests/fixtures/${name}`, root));
  const close = () => w.close();
  return { w, store, S: store.S, tick, $, $$, text, view, go, fire, set, fixture, errors, shared, close };
}
