// Kịch bản theo vai nông dân, chạy trong trình duyệt thật (iPhone: WebKit, Android: Chromium), không tài khoản.
// Mỗi bài là một vai đã đóng trong các lượt dùng thử, gồm cả những đường "làm ngang" mà bài đường thuận hay bỏ sót:
// mở lại hộp lần hai, bấm lại thứ đang chọn, gõ rồi bấm ngay, tải lại trang giữa chừng, mở hai thẻ, xem vườn mẫu rồi làm thật.
// Chỉ chạy trên 2 khổ máy để CI không lâu: iPhone 14 Pro và Android 320 px.
import { test, expect } from '@playwright/test';

const KHO = ['iphone-14-pro', 'android-320'];
test.beforeEach(({ browserName }, info) => test.skip(!KHO.includes(info.project.name), `Kịch bản vai chỉ chạy trên ${KHO.join(', ')} (đang là ${browserName})`));

// Gọi thẳng các phần của app trong trang, để dựng sẵn phần không phải chỗ đang thử và đọc lại số liệu
const app = (page, fn, arg) => page.evaluate(async ([src, a]) => {
  const m = p => import(new URL(p, document.baseURI).href);
  const store = await m('js/store.js');
  return new Function('store', 'a', `return (${src})(store, a)`)(store, a);
}, [fn.toString(), arg]);

async function open(page) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // không gọi mạng ngoài (thời tiết)
  await page.goto('./');
  await expect(page.getByText('Nhật ký canh tác số cho nhà vườn')).toBeVisible();
  return errors;
}
const sheet = page => page.locator('#sheet');
const go = async (page, hash) => { await page.goto(`./#${hash}`); await expect(page.locator('#view')).not.toContainText('Đang mở…'); };
const pressed = page => sheet(page).locator('[data-plot][aria-pressed="true"]');

test('anh Tư, tiêu 3 mảnh: ghi thu hoạch đổi mảnh, bấm lại mảnh đang chọn, số ký về đúng mảnh', async ({ page }) => {
  const errors = await open(page);
  await app(page, async store => {
    for (const [id, name, trees] of [['doi', 'Mảnh trên đồi', 1200], ['nha', 'Mảnh sau nhà', 800], ['suoi', 'Mảnh dưới suối', 450]])
      await store.save('plots', { id, name, crop: 'tieu', trees });
    const y = new Date().getFullYear();
    await store.save('seasons', { id: 'vu', name: 'Vụ tiêu', from: `${y - 1}-06-01`, to: `${y + 1}-05-31` });
  });
  await go(page, 'thu-hoach');
  // Lần 1: ghi cho mảnh sau nhà
  await page.locator('#view [data-harvest]').click();
  await sheet(page).locator('[data-plot="nha"]').click();
  await sheet(page).locator('#h-qty').fill('1500');
  await sheet(page).locator('[data-save]').click();
  await expect(sheet(page)).toBeHidden();
  // Lần 2: hộp nhớ mảnh cũ; bấm mảnh khác là đổi hẳn, không thành 2 mảnh (lượt 3 mảnh)
  await page.locator('#view [data-harvest]').click();
  await expect(pressed(page)).toHaveCount(1);
  await sheet(page).locator('[data-plot="doi"]').click();
  await expect(pressed(page)).toHaveCount(1);
  await expect(sheet(page)).toContainText('Ghi cho: Mảnh trên đồi');
  // Bấm lại mảnh đang chọn cho chắc: vẫn giữ, không thành cả vườn (lượt 5)
  await sheet(page).locator('[data-plot="doi"]').click();
  await expect(sheet(page)).toContainText('Ghi cho: Mảnh trên đồi');
  await sheet(page).locator('#h-qty').fill('2000');
  await sheet(page).locator('[data-save]').click();
  await expect(sheet(page)).toBeHidden();
  const rows = await app(page, store => store.S.sales.filter(s => s.kind === 'thu').map(s => [s.plotIds.join('+'), +s.qty]).sort());
  expect(rows).toEqual([['doi', 2000], ['nha', 1500]]);
  // Thẻ Theo lô ở màn Thu hoạch hiện đúng số ký từng mảnh
  await expect(page.locator('#view')).toContainText('2.000 kg');
  await expect(page.locator('#view')).toContainText('1.500 kg');
  expect(errors).toEqual([]);
});

test('chị Ba, xem vườn mẫu rồi làm thật: thêm lô của mình, xoá vườn mẫu, lô của mình còn', async ({ page }) => {
  const errors = await open(page);
  await page.getByRole('button', { name: 'Xem thử với vườn mẫu' }).click();
  await expect(page.locator('#view')).not.toContainText('Đang tạo vườn mẫu', { timeout: 10000 });
  await app(page, store => store.save('plots', { id: 'cuaem', name: 'Rẫy nhà chị Ba', crop: 'ca_phe', trees: 650 }));
  await go(page, 'cai-dat');
  await page.locator('#view [data-wipe]').click();
  await expect(page.locator('#ask')).toContainText('Xoá vườn mẫu');
  await page.locator('#ask [data-a="1"]').click();
  await expect.poll(() => app(page, store => store.S.plots.map(p => p.name))).toEqual(['Rẫy nhà chị Ba']);
  // Tải lại trang: lô vẫn còn, phần mẫu không quay lại
  await page.reload();
  await expect(page.locator('#view')).not.toContainText('Đang mở…');
  expect(await app(page, store => [store.S.plots.map(p => p.name), !!store.S.settings.sample])).toEqual([['Rẫy nhà chị Ba'], false]);
  expect(errors).toEqual([]);
});

test('chú Bảy, sầu riêng: gõ số phuy rồi bấm Lưu ngay, một lần bấm là lưu (lượt 3)', async ({ page }) => {
  const errors = await open(page);
  await app(page, async store => {
    await store.save('plots', { id: 'l1', name: 'Lô 1', crop: 'sau_rieng', trees: 120 });
    await store.save('items', { id: 'cb', name: 'Canxi-Bo', kind: 'thuoc', unit: 'chai', price: 90000 });
    await store.save('moves', { id: 'mv', kind: 'buy', date: new Date().toISOString().slice(0, 10), itemId: 'cb', qty: 20, price: 1800000 });
    await store.save('recipes', { id: 'rc', name: 'Phun dưỡng trái', task: 'phun', unit: 'phuy 200 lít', lines: [{ itemId: 'cb', qty: 0.5 }], note: '' });
  });
  await go(page, 'nhat-ky');
  await page.locator('#view [data-new]').click();
  await sheet(page).locator('[data-k="recipeId"]').selectOption('rc');
  const before = await app(page, store => store.S.shifts.length);
  // Gõ bằng bàn phím thật rồi chạm nút Lưu ngay, không bấm ra chỗ khác trước
  await sheet(page).locator('[data-k="tanks"]').click();
  await page.keyboard.type('6');
  await sheet(page).locator('[data-save]').click();
  const ask = page.locator('#ask[open]');
  if (await ask.isVisible().catch(() => false)) await ask.locator('[data-a="1"]').click();
  await expect.poll(() => app(page, store => store.S.shifts.length)).toBe(before + 1);
  expect(await app(page, store => store.S.shifts.at(-1).materials.map(l => [l.itemId, +l.qty]))).toEqual([['cb', 3]]);
  expect(errors).toEqual([]);
});

test('đang ghi ca thì điện thoại tải lại trang: mở lại không treo, sổ còn nguyên', async ({ page }) => {
  const errors = await open(page);
  await app(page, async store => {
    await store.save('plots', { id: 'a', name: 'Lô A', crop: 'tieu', trees: 300 });
    await store.save('shifts', { id: 'ca1', date: new Date().toISOString().slice(0, 10), type: 'bon', plotIds: ['a'], materials: [], labor: [], other: 500000, note: 'Bón đợt 1' });
  });
  await go(page, 'nhat-ky');
  await page.locator('#view [data-new]').click();
  await expect(sheet(page)).toBeVisible();
  await page.reload();
  await expect(page.locator('#view')).not.toContainText('Đang mở…', { timeout: 10000 });
  await go(page, 'nhat-ky');
  await expect(page.locator('#view')).toContainText('Bón đợt 1');
  expect(errors).toEqual([]);
});

test('mở thêm thẻ thứ hai (bấm link trong Zalo khi app đang mở): thẻ mới vẫn thấy sổ, ghi ở thẻ này thẻ kia thấy sau khi mở lại', async ({ page, context }) => {
  const errors = await open(page);
  await app(page, store => store.save('plots', { id: 'a', name: 'Lô nhà ông Năm', crop: 'ca_phe', trees: 500 }));
  const page2 = await context.newPage();
  page2.on('pageerror', e => errors.push(String(e)));
  await page2.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await page2.goto('./#cai-dat');
  await expect(page2.locator('#view')).toContainText('Lô nhà ông Năm', { timeout: 10000 });
  await app(page2, store => store.save('plots', { id: 'b', name: 'Lô mới ở thẻ hai', crop: 'ca_phe', trees: 200 }));
  await page.reload();
  await go(page, 'cai-dat');
  await expect(page.locator('#view')).toContainText('Lô mới ở thẻ hai');
  expect(errors).toEqual([]);
});
