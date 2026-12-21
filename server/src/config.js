// Cài đặt lấy từ biến môi trường (file .env ở thư mục gốc, docker compose truyền vào).
const env = process.env;
const yes = v => /^(1|true|yes|co|có)$/i.test(String(v || '').trim());

export const config = {
  port: Number(env.PORT) || 3000,
  version: '2.1.0',
  allowSignup: env.ALLOW_SIGNUP === undefined ? true : yes(env.ALLOW_SIGNUP),
  trustProxy: yes(env.TRUST_PROXY),
  photoDir: env.PHOTO_DIR || '/data/photos',
  siteName: env.SITE_NAME || 'Nongdan',
  dataContact: env.DATA_CONTACT || '',
  dataLocation: env.DATA_LOCATION || '',
  backupDays: Number(env.BACKUP_KEEP_DAYS) || 14,
  // Đổi nội dung lời đồng ý (trên app và ở đây) thì tăng số này: người dùng được hỏi lại lúc đăng nhập
  consentVer: 1,
  sessionDays: 180,
  maxBody: 4 * 1024 * 1024,
  maxPhoto: 2 * 1024 * 1024,
  maxRecord: 256 * 1024,
  maxPush: 500,
  pullLimit: 1000
};

// Các bảng của app được đồng bộ (DATA trong js/store.js) và phần chung của cài đặt vườn
export const STORES = ['plots', 'items', 'moves', 'recipes', 'workers', 'shifts', 'payments', 'seasons', 'reminders',
  'flowers', 'guide', 'dealers', 'purchases', 'dealerPays', 'plans', 'notes', 'imports', 'groups', 'sales', 'posts', 'meta'];
