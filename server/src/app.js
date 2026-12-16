// Ghép các phần của máy chủ thành một hàm xử lý yêu cầu.
import { config } from './config.js';
import { q } from './db.js';
import { router } from './http.js';
import { authRoutes } from './auth.js';
import { syncRoutes } from './sync.js';
import { photoRoutes } from './photos.js';
import { accountRoutes } from './account.js';

export function makeApp() {
  const r = router();
  r.get('/api/health', async () => { await q('SELECT 1'); return { ok: true, version: config.version }; });
  // Thông tin cho màn tạo tài khoản và trang Dữ liệu của bạn
  r.get('/api/info', async () => ({
    name: config.siteName, version: config.version, allowSignup: config.allowSignup, consentVer: config.consentVer,
    dataContact: config.dataContact, dataLocation: config.dataLocation, backupDays: config.backupDays
  }));
  authRoutes(r);
  syncRoutes(r);
  photoRoutes(r);
  accountRoutes(r);
  return r.handle;
}
