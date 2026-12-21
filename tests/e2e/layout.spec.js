// Soát giao diện trên nhiều khổ điện thoại (iPhone bằng WebKit, Android bằng Chromium):
// không tràn ngang, ô nhập không chồng nhau, chữ trên nút không bị cắt, nội dung không bị thanh dưới che.
// Mỗi màn và biểu mẫu được chụp ảnh vào test-results/anh/<khổ máy>/.
import { test, expect } from '@playwright/test';

const screens = ['hom-nay', 'nhat-ky', 'kho', 'cong-thuc', 'nhan-cong', 'chi-phi', 'thu-hoach', 'lich', 'ke-hoach',
  'thoi-tiet', 'cam-nang', 'nhap-file', 'nhom', 'cai-dat', 'du-lieu', 'so-do'];

// Biểu mẫu mở từ nút trên từng màn: [màn, nút, tên ảnh]
const forms = [
  ['nhat-ky', '[data-new]', 'them-ca'],
  ['kho', '[data-buy]', 'nhap-hang'],
  ['kho', '[data-newitem]', 'mat-hang'],
  ['cong-thuc', '[data-new]', 'cong-thuc'],
  ['nhan-cong', '[data-new]', 'cong-nhan'],
  ['thu-hoach', '[data-harvest]', 'thu-hoach'],
  ['thu-hoach', '[data-dry]', 'phoi-xong'],
  ['thu-hoach', '[data-sale]', 'ban'],
  ['lich', '[data-newrem]', 'nhac-viec'],
  ['lich', '[data-newflo]', 'dot-hoa'],
  ['ke-hoach', '[data-new]', 'viec-du-kien'],
  ['cam-nang', '[data-new]', 'giai-doan'],
  ['cam-nang', '[data-photoask]', 'hoi-anh-cam-nang'],
  ['hom-nay', '[data-photoask]', 'hoi-anh'],
  ['nhom', '[data-join]', 'vao-nhom'],
  ['nhom', '[data-setup]', 'lap-nhom'],
  ['cai-dat', '[data-sync]', 'dong-bo'],
  ['so-do', '.pmap [data-r="3"][data-c="12"]', 'tru'],
];

// Đo trong trang: trả về danh sách lỗi giao diện thấy được
function audit() {
  const box = document.querySelector('dialog[open]') || document.querySelector('#view');
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !el.closest('details:not([open]) > :not(summary)'); };
  const name = el => (el.id ? '#' + el.id : el.tagName.toLowerCase()) + (el.textContent || el.placeholder || el.value || '').trim().slice(0, 30).replace(/^/, ' ');
  const bad = [];
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth - window.innerWidth > 1) bad.push(`trang tràn ngang ${document.documentElement.scrollWidth - window.innerWidth}px`);
  const ctrls = [...box.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),select,textarea,button,.btn')].filter(vis)
    .filter(el => !el.closest('.pmap')); // ô trụ trong sơ đồ cuộn ngang được, không tính là tràn
  for (const el of ctrls) {
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1) bad.push(`ra ngoài màn hình: ${name(el)}`);
    const p = el.closest('label') || el.parentElement;
    const pr = p.getBoundingClientRect();
    const ps = getComputedStyle(p);
    if (ps.overflowX === 'visible' && r.right > pr.right + 1.5 && p.tagName === 'LABEL') bad.push(`tràn khỏi ô của nó: ${name(el)}`);
    if (el.matches('button,.btn') && el.scrollWidth > el.clientWidth + 1) bad.push(`chữ trên nút bị cắt: ${name(el)}`);
  }
  // Hai ô nhập hoặc nút không được chồng lên nhau
  for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) {
    const a = ctrls[i], b = ctrls[j];
    if (a.contains(b) || b.contains(a)) continue;
    // Đầu và hàng nút Lưu của biểu mẫu dính ở mép, nội dung cuộn bên dưới là bình thường
    if (a.closest('.sh-foot,.sh-head') !== b.closest('.sh-foot,.sh-head')) continue;
    const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (w > 2 && h > 2) bad.push(`chồng nhau: ${name(a)} / ${name(b)}`);
  }
  // Ô nằm cạnh nhau trong một hàng thì cao bằng nhau
  for (const g of box.querySelectorAll('.g2')) {
    const fields = [...g.children].map(c => c.querySelector(':scope > input, :scope > select')).filter(e => e && vis(e));
    const rows = {};
    for (const f of fields) (rows[Math.round(f.getBoundingClientRect().top / 8)] ||= []).push(f);
    for (const fs of Object.values(rows)) {
      const hs = fs.map(f => f.getBoundingClientRect().height);
      if (Math.max(...hs) - Math.min(...hs) > 2) bad.push(`ô cùng hàng cao khác nhau: ${fs.map((f, i) => name(f).slice(0, 18) + ' ' + Math.round(hs[i])).join(', ')}`);
    }
  }
  return bad;
}

async function bottomCovered(page) {
  // Cuộn hết trang: phần cuối nội dung phải nằm trên thanh dưới
  return page.evaluate(async () => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise(r => setTimeout(r, 150));
    const nav = document.querySelector('.bottom');
    if (!nav || getComputedStyle(nav).display === 'none') return '';
    const last = [...document.querySelectorAll('#view > *')].filter(e => e.getBoundingClientRect().height > 0).at(-1);
    if (!last) return '';
    const over = last.getBoundingClientRect().bottom - nav.getBoundingClientRect().top;
    return over > 1 ? `phần cuối bị thanh dưới che ${Math.round(over)}px` : '';
  });
}

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // không gọi mạng ngoài
  await page.goto('./');
  await page.getByRole('button', { name: 'Xem thử với vườn mẫu' }).click();
  await expect(page.locator('#view')).not.toContainText('Đang tạo vườn mẫu', { timeout: 10000 });
});

test('mọi màn: không tràn, không chồng, không bị che', async ({ page }, info) => {
  const all = [];
  for (const s of screens) {
    await page.goto(`./#${s}`);
    await expect(page.locator('#view')).not.toBeEmpty();
    await page.waitForTimeout(200);
    const bad = await page.evaluate(audit);
    const covered = await bottomCovered(page);
    if (covered) bad.push(covered);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `test-results/anh/${info.project.name}/man-${s}.png`, fullPage: true });
    all.push(...bad.map(b => `${s}: ${b}`));
  }
  expect(all).toEqual([]);
});

test('mọi biểu mẫu: không tràn, không chồng', async ({ page }, info) => {
  const all = [];
  for (const [s, btn, shot] of forms) {
    await page.goto('./#hom-nay');
    await page.goto(`./#${s}`);
    const b = page.locator(`#view ${btn}`).first();
    try { await b.waitFor({ timeout: 5000 }); } catch { all.push(`${shot}: không thấy nút ${btn}`); continue; }
    await b.click();
    await expect(page.locator('dialog[open]').first()).toBeVisible();
    await page.waitForTimeout(250);
    const bad = await page.evaluate(audit);
    await page.screenshot({ path: `test-results/anh/${info.project.name}/form-${shot}.png` });
    // Cuộn xuống cuối biểu mẫu: hàng nút Lưu phải nằm trong màn hình
    const foot = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]');
      d.scrollTop = d.scrollHeight;
      const f = d.querySelector('.sh-foot');
      if (!f) return '';
      const r = f.getBoundingClientRect();
      if (r.bottom > window.innerHeight + 1) return `hàng nút Lưu ra ngoài màn hình ${Math.round(r.bottom - window.innerHeight)}px`;
      // Cuộn hết thì ô cuối cùng phải nằm trên hàng nút Lưu, không bị che
      const last = [...d.querySelectorAll('input,select,textarea,button')].filter(e => !e.closest('.sh-foot,.sh-head') && e.getBoundingClientRect().height > 0).at(-1);
      const over = last ? last.getBoundingClientRect().bottom - r.top : 0;
      return over > 1 ? `ô cuối bị hàng nút Lưu che ${Math.round(over)}px` : '';
    });
    if (foot) bad.push(foot);
    await page.screenshot({ path: `test-results/anh/${info.project.name}/form-${shot}-cuoi.png` });
    all.push(...bad.map(x => `${shot}: ${x}`));
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
  }
  expect(all).toEqual([]);
});
