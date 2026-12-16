// Mở app trên màn hình điện thoại, tạo vườn mẫu rồi đi qua từng màn.
import { test, expect } from '@playwright/test';

const screens = ['hom-nay', 'nhat-ky', 'kho', 'cong-thuc', 'nhan-cong', 'chi-phi', 'thu-hoach', 'lich', 'ke-hoach', 'thoi-tiet', 'cam-nang', 'nhap-file', 'nhom', 'cai-dat', 'so-do'];

test('vườn mẫu và mọi màn đều mở được trên điện thoại', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // không gọi mạng ngoài (thời tiết)
  await page.goto('./');
  await expect(page.getByText('Nhật ký canh tác số cho nhà vườn')).toBeVisible();
  await page.getByRole('button', { name: 'Xem thử với vườn mẫu' }).click();
  await expect(page.locator('#view')).not.toContainText('Đang tạo vườn mẫu', { timeout: 10000 });
  for (const s of screens) {
    await page.goto(`./#${s}`);
    await expect(page.locator('#view')).not.toBeEmpty();
    await expect(page.locator('#view')).not.toContainText('Có lỗi');
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(wide, `màn ${s} không tràn ngang`).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});
