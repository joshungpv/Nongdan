// Thử trên màn hình điện thoại bằng trình duyệt thật: iPhone dùng WebKit (lõi của Safari), Android dùng Chromium.
// Lần đầu: npx playwright install chromium webkit   Sau đó: npm run e2e
// CI chạy cùng các khổ máy này và lưu ảnh chụp từng màn trong test-results/anh/.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90000,
  // Trên GitHub Actions: lỗi hiện thành chú thích ngay trên PR
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: { baseURL: 'http://localhost:4173/Nongdan/', locale: 'vi-VN', serviceWorkers: 'block' },
  webServer: { command: 'node tests/serve.js', url: 'http://localhost:4173/Nongdan/', reuseExistingServer: true },
  projects: [
    { name: 'iphone-se', use: { ...devices['iPhone SE (3rd gen)'] } },
    { name: 'iphone-14-pro', use: { ...devices['iPhone 14 Pro'] } },
    { name: 'iphone-14-pro-max', use: { ...devices['iPhone 14 Pro Max'] } },
    { name: 'android-360', use: { ...devices['Galaxy S24'] } },
    { name: 'android-pixel-7', use: { ...devices['Pixel 7'] } },
    { name: 'android-320', use: { ...devices['Galaxy S9+'] } },
  ],
});
