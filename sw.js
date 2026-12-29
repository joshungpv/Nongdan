// Cho app mở được khi không có mạng: giữ sẵn các tệp của app trong máy.
// Đổi số phiên bản mỗi lần phát hành để máy tải bản mới.
const VERSION = 'nongdan-v70';
const ASSETS = [
  './', 'index.html', 'app.css', 'manifest.webmanifest',
  'icons/logo.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  'js/app.js', 'js/db.js', 'js/store.js', 'js/util.js', 'js/ui.js', 'js/icons.js', 'js/weather.js', 'js/backup.js', 'js/sample.js', 'js/guideData.js',
  'js/views/today.js', 'js/views/shifts.js', 'js/views/shiftForm.js', 'js/views/stock.js', 'js/views/recipes.js', 'js/views/labor.js',
  'js/views/costs.js', 'js/views/calendar.js', 'js/views/weatherView.js', 'js/views/guide.js', 'js/views/settings.js', 'js/views/sync.js', 'js/views/dealers.js', 'js/photos.js', 'js/views/plan.js', 'js/planTemplates.js', 'js/ask.js', 'js/askPhoto.js', 'js/xlsx.js', 'js/importer.js', 'js/importRead.js', 'js/importExtra.js', 'js/importPlots.js', 'js/views/importView.js', 'js/views/importBits.js', 'js/groups.js', 'js/migrate.js', 'js/errlog.js', 'js/views/errors.js', 'js/team.js', 'js/views/team.js', 'js/views/teamForms.js', 'js/sales.js', 'js/plotKg.js', 'js/views/harvest.js', 'js/views/harvestForms.js', 'js/views/dryForm.js', 'js/views/privacy.js', 'js/exporter.js', 'apps-script/Code.gs', 'js/update.js', 'js/cloud.js', 'js/cloudApi.js', 'js/views/account.js', 'js/views/accountManage.js', 'js/posts.js', 'js/views/postMap.js', 'js/views/setupCard.js', 'js/views/plotPick.js', 'js/storeFast.js', 'js/fileBackup.js', 'js/sampleWipe.js', 'js/recName.js', 'js/views/conflicts.js', 'js/geoGrid.js', 'js/plotGeo.js', 'js/views/plotGeoView.js', 'js/views/plotShape.js', 'js/workerMerge.js', 'js/stockFix.js', 'js/seasonStock.js', 'js/matCost.js', 'js/views/seasonNudge.js', 'js/views/seasonCompare.js', 'js/youngPlots.js', 'js/restoreSafe.js', 'js/recipeShare.js', 'js/wipe.js', 'js/appLock.js', 'js/views/lockCard.js', 'js/views/lockForgot.js', 'js/views/teamMatch.js',
  'fonts/be-vietnam-pro-400-vietnamese.woff2', 'fonts/be-vietnam-pro-400-latin.woff2', 'fonts/be-vietnam-pro-500-vietnamese.woff2', 'fonts/be-vietnam-pro-500-latin.woff2', 'fonts/be-vietnam-pro-600-vietnamese.woff2', 'fonts/be-vietnam-pro-600-latin.woff2', 'fonts/be-vietnam-pro-700-vietnamese.woff2', 'fonts/be-vietnam-pro-700-latin.woff2'
];

self.addEventListener('install', e => {
  // cache: 'reload' để lấy đúng bản mới trên máy chủ, không lấy bản cũ trình duyệt còn giữ
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin) return; // thời tiết, Google Sheets: đi thẳng ra mạng (font đã gói trong app)
  if (sameOrigin && url.pathname.startsWith(new URL('api/', self.registration.scope).pathname)) return; // máy chủ Nongdan: không bao giờ giữ bản cũ
  // Dùng bản trong máy trước cho nhanh, đồng thời tải bản mới về cất cho lần sau
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(req, { ignoreSearch: sameOrigin });
    const net = fetch(req, sameOrigin ? { cache: 'no-cache' } : {}).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
