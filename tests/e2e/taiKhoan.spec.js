// Tài khoản và đồng bộ trên máy chủ Nongdan thật (bản 2.0.0), chạy trên bộ Docker Compose:
// hai điện thoại cùng một tài khoản, ghi ở máy này thấy ở máy kia, mất mạng rồi có mạng lại, ảnh.
// Chỉ chạy khi có máy chủ: NONGDAN_URL=https://localhost:18443/ npx playwright test tests/e2e/taiKhoan.spec.js
import { test, expect } from '@playwright/test';

const URL = process.env.NONGDAN_URL;
test.skip(!URL, 'Cần NONGDAN_URL trỏ tới máy chủ Nongdan (bộ Docker Compose)');
test.use({ baseURL: URL, ignoreHTTPSErrors: true });

// Gọi thẳng các phần của app trong trang, để chuẩn bị số liệu và đọc lại cho nhanh
const app = (page, fn, arg) => page.evaluate(async ([src, a]) => {
  const m = p => import(new URL(p, document.baseURI).href);
  const store = await m('js/store.js'), db = await m('js/db.js'), cloud = await m('js/cloud.js');
  return new Function('store', 'db', 'cloud', 'a', `return (${src})(store, db, cloud, a)`)(store, db, cloud, a);
}, [fn.toString(), arg]);
const plotNames = page => app(page, store => store.S.plots.map(p => p.name).sort());
const addPlot = (page, name) => app(page, (store, db, cloud, n) => store.save('plots', { id: 'p-' + Math.random().toString(36).slice(2), name: n, crop: 'tieu', trees: 120 }), name);
const syncNow = async page => {
  await page.locator('#syncTop').click();
  await page.locator('#sheet [data-now]').click();
  await expect(page.locator('#sheet [data-acline]')).toContainText('Đã đồng bộ lúc', { timeout: 15000 });
  await page.locator('#sheet [data-close]').click();
};

test('hai điện thoại cùng một tài khoản: tạo tài khoản, đăng nhập máy thứ hai, ghi qua lại, mất mạng rồi có mạng', async ({ browser, browserName }, info) => {
  const phone = '09' + String(Date.now()).slice(-6) + String(info.project.name.length).padStart(2, '0');
  const pass = 'matkhau-thu-123';
  const errors = [];
  const open = async () => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // không gọi mạng ngoài (thời tiết)
    await page.goto('./');
    return { ctx, page };
  };

  // Máy A: đã ghi một lô, rồi tạo tài khoản. Sổ trên máy được đưa lên.
  const A = await open();
  await expect(A.page.getByText('Dùng trên nhiều máy?')).toBeVisible();
  await addPlot(A.page, 'Lô tiêu máy A');
  await A.page.goto('./#cai-dat');
  await A.page.locator('#view [data-acc]').click();
  await A.page.locator('#sheet [data-new]').click();
  await A.page.locator('#ac-name').fill('Anh Ba');
  await A.page.locator('#ac-phone').fill(phone);
  await A.page.locator('#ac-pass').fill(pass);
  await A.page.locator('#ac-ok').check();
  await A.page.locator('#sheet [data-make]').click();
  // Máy đăng nhập và đưa sổ lên trước, rồi mới hiện mã khôi phục (lỡ tắt app ở màn mã vẫn đã đăng nhập)
  await expect(A.page.locator('#sheet [data-code]')).toHaveText(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/, { timeout: 15000 });
  await expect(A.page.locator('#syncTop')).toContainText('Tài khoản');
  await A.page.locator('#sheet [data-done]').click();
  await expect(A.page.locator('#toast')).toContainText('Đã cất mã khôi phục');

  // Máy B: đăng nhập, lấy được sổ của máy A
  const B = await open();
  await B.page.locator('#syncTop').click();
  await B.page.locator('#ac-phone').fill(phone);
  await B.page.locator('#ac-pass').fill(pass);
  await B.page.locator('#sheet [data-login]').click();
  await expect(B.page.locator('#toast')).toContainText('Đã đăng nhập và đồng bộ', { timeout: 15000 });
  expect(await plotNames(B.page)).toEqual(['Lô tiêu máy A']);
  await B.page.goto('./#cai-dat');
  await expect(B.page.locator('#view')).toContainText(phone);

  // Máy B ghi thêm, có cả ảnh; máy A lấy về.
  // WebKit của Playwright trên Linux không cất được ảnh (Blob) vào IndexedDB, Safari thật thì được,
  // nên phần ảnh chỉ thử trên Chromium (ảnh còn được thử trong tests/cloud.test.js và tests/cloudMayChu.test.js).
  const photo = browserName !== 'webkit';
  await addPlot(B.page, 'Lô tiêu máy B');
  if (photo) await app(B.page, (store, db) => db.put('photos', { id: 'anh-thu', blob: new Blob([new Uint8Array([255, 216, 255, 224, 1, 2, 3, 255, 217])], { type: 'image/jpeg' }) }));
  await syncNow(B.page);
  await syncNow(A.page);
  expect(await plotNames(A.page)).toEqual(['Lô tiêu máy A', 'Lô tiêu máy B']);
  if (photo) expect(await app(A.page, async (store, db) => !!(await db.get('photos', 'anh-thu'))), 'ảnh chụp ở máy B về máy A').toBe(true);

  // Máy A mất mạng: vẫn ghi được, Hôm nay báo còn chờ gửi; có mạng lại thì tự gửi
  await A.ctx.setOffline(true);
  await addPlot(A.page, 'Lô ghi lúc mất mạng');
  await A.page.goto('./#hom-nay');
  await expect(A.page.locator('#view')).toContainText('sẽ gửi khi có mạng', { timeout: 15000 });
  await A.ctx.setOffline(false);
  await expect(A.page.locator('#view')).toContainText('Đã đồng bộ tài khoản lúc', { timeout: 15000 });
  await syncNow(B.page);
  expect(await plotNames(B.page)).toContain('Lô ghi lúc mất mạng');

  // Máy B đăng xuất và xoá trên máy: sổ trên tài khoản còn, máy A vẫn đồng bộ bình thường
  await B.page.goto('./#cai-dat');
  await B.page.locator('#view [data-accout]').click();
  await B.page.locator('#ask [data-a="2"]').click(); // 0 Không đăng xuất, 1 giữ sổ, 2 xoá sổ trên máy
  await expect(B.page.locator('#toast')).toContainText('Đã đăng xuất và xoá dữ liệu trên máy này');
  expect(await plotNames(B.page)).toEqual([]);
  await syncNow(A.page);
  expect(await plotNames(A.page)).toHaveLength(3);

  expect(errors).toEqual([]);
  await A.ctx.close(); await B.ctx.close();
});
