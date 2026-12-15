// @ts-check
// Báo có bản mới: khi trình duyệt tải xong bản app mới thì hiện thanh "Tải lại".
// Mở app lại hoặc quay lại tab cũng hỏi máy chủ có bản mới không.

// Bản mới tới ngay lúc vừa mở app (chưa gõ gì, chưa mở biểu mẫu) thì tải lại luôn, khỏi bấm.
export const EARLY_MS = 15000;

/** Đang mở biểu mẫu hay đang gõ thì không tự tải lại, để không mất chữ đang gõ */
export const busy = () => !!document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');

/**
 * @param {any} sw navigator.serviceWorker
 * @param {() => void} show hiện thanh báo
 * @param {() => void} [reloadNow] tải lại ngay khi vừa mở app
 * @param {() => number} [now]
 */
export function watchUpdates(sw, show, reloadNow, now = () => Date.now()) {
  if (!sw) return;
  const had = !!sw.controller; // lần đầu cài app thì không báo
  const opened = now();
  let shown = false;
  sw.addEventListener('controllerchange', () => {
    if (!had || shown) return;
    shown = true;
    if (reloadNow && now() - opened < EARLY_MS && !busy()) reloadNow(); else show();
  });
  Promise.resolve(sw.register('sw.js')).then(reg => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && reg && reg.update) reg.update().catch(() => {});
    });
  }).catch(() => {});
}

/** Thanh báo ở cuối màn hình, bấm Tải lại thì mở bản mới. Dữ liệu đã nằm trong máy nên không mất. */
export function updateBar(reload = () => location.reload()) {
  if (document.getElementById('updateBar')) return;
  const d = document.createElement('div');
  d.id = 'updateBar'; d.className = 'update-bar'; d.setAttribute('role', 'status');
  d.innerHTML = '<span>Có bản mới của Nongdan.</span><button type="button" class="btn sm pri" data-reload>Tải lại</button><button type="button" class="icon" data-later aria-label="Để sau">✕</button>';
  d.onclick = e => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('[data-reload]')) reload();
    else if (t.closest('[data-later]')) d.remove();
  };
  document.body.append(d);
}
