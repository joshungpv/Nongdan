// Thử nhanh trên màn hình điện thoại bằng trình duyệt thật.
// Lần đầu: npx playwright install chromium webkit   Sau đó: npm run e2e
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30000,
  use: { baseURL: 'http://localhost:4173/Nongdan/', locale: 'vi-VN', serviceWorkers: 'block' },
  webServer: { command: 'node tests/serve.js', url: 'http://localhost:4173/Nongdan/', reuseExistingServer: true },
  projects: [
    { name: 'Android', use: { ...devices['Pixel 7'] } },
    { name: 'iPhone', use: { ...devices['iPhone 13'] } },
  ],
});
