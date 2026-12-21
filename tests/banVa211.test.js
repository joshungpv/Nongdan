// Bản vá 2.1.1 (dùng thử link GitHub không tài khoản, 21/12/2026): hai thẻ khi có bản mới, kẹt "Đang mở…",
// nhắc tải file sao lưu ở Hôm nay, lô đầu đoán cây theo tên vườn, kho một mặt hàng thì chọn sẵn.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, $, tick, view, go } = env;
const { openShift } = await import('../js/views/shiftForm.js');
after(() => env.close());
const body = () => $('#sheet .sh-body');

test('vườn mới chưa có sổ: Hôm nay không nhắc sao lưu', async () => {
  await tick(100);
  await go('#hom-nay');
  assert.doesNotMatch(view(), /Tải file sao lưu/);
});

test('lô đầu tiên chọn sẵn cây theo tên vườn', async () => {
  await store.setSettings({ gardenName: 'Vườn tiêu anh Tư' });
  await go('#cai-dat');
  [...w.document.querySelectorAll('#view button')].find(b => /Thêm lô/.test(b.textContent)).click(); await tick();
  assert.equal(body().querySelector('select').value, 'tieu');
  $('#sheet [data-close]').click(); await tick();
  const { cropFromName } = await import('../js/views/settings.js');
  assert.equal(cropFromName('Rẫy cà phê Đắk Mil'), 'ca_phe');
  assert.equal(cropFromName('Vườn sầu riêng'), 'sau_rieng');
  assert.equal(cropFromName('Vườn nhà Ba'), '');
});

test('có sổ mà chưa sao lưu: Hôm nay nhắc tải file, bấm là tải và thôi nhắc', async () => {
  await store.save('plots', { id: 'l1', name: 'Lô 1', crop: 'tieu', trees: 800 });
  await go('#hom-nay');
  assert.match(view(), /Sổ vườn chỉ nằm trên máy này/);
  assert.match(view(), /Chưa sao lưu ra file lần nào/);
  assert.ok($('#view [data-sync]'), 'Google Sheets vẫn còn là cách thứ hai');
  let saved = null;
  const real = w.HTMLAnchorElement.prototype.click;
  w.HTMLAnchorElement.prototype.click = function () { saved = this.download; };
  $('#view [data-filebak]').click(); await tick(80);
  w.HTMLAnchorElement.prototype.click = real;
  assert.match(saved || '', /^nongdan-\d{4}-\d{2}-\d{2}\.json$/, 'tải file sao lưu');
  assert.ok(S.settings.fileBackupAt > 0);
  await go('#hom-nay');
  assert.doesNotMatch(view(), /Sổ vườn chỉ nằm trên máy này/, 'vừa sao lưu thì thôi nhắc');
  await go('#cai-dat');
  assert.match(view(), /Lần sao lưu ra file gần nhất: \d{2}\/\d{2}\/\d{4}/);
});

test('sao lưu đã hơn một tháng và có thay đổi: nhắc lại', async () => {
  const { backupDue } = await import('../js/fileBackup.js');
  await store.setSettings({ fileBackupAt: Date.now() - 40 * 864e5 });
  store.markChanged();
  assert.equal(backupDue(), true);
  await store.setSettings({ fileBackupAt: Date.now() - 40 * 864e5 });
  store.markChanged(Date.now() - 50 * 864e5);
  assert.equal(backupDue(), false, 'không có gì mới từ lần sao lưu thì không nhắc');
});

test('kho chỉ có một mặt hàng: dòng vật tư trong ca chọn sẵn mặt hàng đó', async () => {
  await store.save('items', { id: 'npk', name: 'NPK 16-16-8', kind: 'phan', unit: 'kg' });
  openShift(null, { type: 'bon' }); await tick();
  body().querySelector('[data-add-m]').click(); await tick();
  assert.equal(body().querySelector('[data-m="itemId"]').value, 'npk');
  $('#sheet [data-close]').click(); await tick();
});

test('thẻ khác còn mở bản cũ: chờ, không dùng bộ nhớ tạm; thẻ cũ nhường sổ khi thẻ khác mở bản mới', async () => {
  const reqs = [];
  const saved = globalThis.indexedDB;
  globalThis.indexedDB = { open: () => { const r = {}; reqs.push(r); return r; } };
  try {
    const db = await import('../js/db.js?thu-hai-the');
    let blocked = 0, old = 0;
    db.onDbWait(() => blocked++, () => old++);
    let done = false;
    const ready = db.ready().then(p => { done = true; return p; });
    await tick(10);
    reqs[0].onblocked();
    await tick(10);
    assert.equal(blocked, 1, 'báo đang chờ thẻ khác');
    assert.equal(done, false, 'chưa mở sổ, cũng không chuyển sang bộ nhớ tạm');
    let closed = false;
    reqs[0].result = { close: () => { closed = true; } };
    reqs[0].onsuccess();
    assert.equal(await ready, true, 'thẻ kia đóng thì mở được sổ thật');
    reqs[0].result.onversionchange();
    assert.ok(closed, 'nhường sổ cho thẻ mở bản mới');
    assert.equal(old, 1, 'báo tải lại');
  } finally { globalThis.indexedDB = saved; }
});

test('app mở quá lâu vẫn ở "Đang mở…": hiện nút Tải lại, có mạng thì thêm nút lấy bản app mới', async () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1].replace('}, 10000);', '}, 5);');
  const dom = new JSDOM(`<main id="view"><p>Đang mở…</p></main><script>${script}</script>`, { runScripts: 'dangerously' });
  await new Promise(r => setTimeout(r, 30));
  const v = dom.window.document.getElementById('view');
  assert.match(v.textContent, /mở lâu hơn thường lệ/);
  assert.ok(dom.window.document.getElementById('bootReload'));
  assert.ok(dom.window.document.getElementById('bootFresh'), 'jsdom coi như có mạng');
  dom.window.close();
  const ok = new JSDOM(`<main id="view"><p>Hôm nay</p></main><script>${script}</script>`, { runScripts: 'dangerously' });
  await new Promise(r => setTimeout(r, 30));
  assert.equal(ok.window.document.getElementById('bootReload'), null, 'app đã mở thì không đụng tới');
  ok.window.close();
});
