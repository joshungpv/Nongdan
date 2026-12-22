// Dùng thử 21/12/2026: nông dân tiêu có 3 mảnh vườn, không tài khoản. Thu hoạch không còn ghi nhầm sang mảnh cũ,
// chi phí Cả vườn chia theo trụ ở màn Chi phí như màn Thu hoạch, người làm trùng tên không tạo thêm,
// Cài đặt nói rõ mỗi mảnh là một lô, nút Đồng bộ thôi chấm cam khi đã tải file sao lưu.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, $, tick, view, go } = env;
const { openHarvest } = await import('../js/views/harvestForms.js');
const { openPost } = await import('../js/views/postMap.js');
after(() => env.close());
const body = () => $('#sheet .sh-body');
const chips = () => [...body().querySelectorAll('[data-plot][aria-pressed="true"]')].map(b => b.dataset.plot).filter(Boolean);
const today = new Date().toISOString().slice(0, 10);

test('Cài đặt: chưa có lô thì nhắc mỗi mảnh là một lô', async () => {
  await tick(100);
  await go('#cai-dat');
  assert.match(view(), /Thêm mỗi mảnh là một lô/);
  for (const [id, name, trees] of [['nha', 'Mảnh sau nhà', 800], ['ray', 'Mảnh rẫy trên đồi', 1200], ['suoi', 'Mảnh dưới suối', 450]])
    await store.save('plots', { id, name, crop: 'tieu', trees, rows: id === 'nha' ? 20 : '', cols: id === 'nha' ? 40 : '' });
  await go('#cai-dat');
  assert.doesNotMatch(view(), /Thêm mỗi mảnh là một lô/, 'đã có nhiều lô thì thôi nhắc');
});

test('thu hoạch: mở lại chọn sẵn mảnh lần trước, bấm mảnh khác là đổi hẳn sang mảnh đó', async () => {
  openHarvest(null); await tick();
  body().querySelector('[data-plot="nha"]').click(); await tick();
  body().querySelector('#h-qty').value = '1200';
  body().querySelector('[data-save]').click(); await tick(50);
  openHarvest(null); await tick();
  assert.deepEqual(chips(), ['nha'], 'nhớ mảnh lần trước');
  body().querySelector('[data-plot="ray"]').click(); await tick();
  assert.deepEqual(chips(), ['ray'], 'đổi sang mảnh mới, không chọn thêm');
  assert.match(body().textContent, /Ghi cho: Mảnh rẫy trên đồi/);
  body().querySelector('[data-plot="ray"]').click(); await tick();
  assert.deepEqual(chips(), ['ray'], 'bấm lại mảnh đang chọn thì vẫn giữ (lượt 5)');
  body().querySelector('[data-plot=""]').click(); await tick();
  assert.deepEqual(chips(), [], 'muốn ghi cả vườn thì bấm nút Cả vườn');
  assert.match(body().textContent, /Ghi cho: cả vườn/);
  // Hái chung hai mảnh: bấm Chọn thêm lô
  body().querySelector('[data-plot="nha"]').click(); await tick();
  body().querySelector('[data-multi]').click(); await tick();
  body().querySelector('[data-plot="suoi"]').click(); await tick();
  assert.deepEqual(chips().sort(), ['nha', 'suoi']);
  body().querySelector('#h-qty').value = '300';
  body().querySelector('[data-save]').click(); await tick(50);
  const last = S.sales.filter(x => x.kind === 'thu').sort((a, b) => b.updatedAt - a.updatedAt)[0];
  assert.deepEqual([...last.plotIds].sort(), ['nha', 'suoi']);
  // Mở lại sau lần hái chung: vẫn chọn thêm được; bấm Chỉ chọn một lô thì còn một
  openHarvest(null); await tick();
  assert.ok(/Chỉ chọn một lô/.test(body().querySelector('[data-multi]').textContent));
  body().querySelector('[data-multi]').click(); await tick();
  assert.equal(chips().length, 1);
  $('#sheet [data-close]').click(); await tick();
});

test('chi phí theo lô: ca Cả vườn chia cho các mảnh theo số trụ, khớp màn Thu hoạch', async () => {
  await store.save('shifts', { id: 'ca1', date: today, type: 'phun', plotIds: [], materials: [], labor: [], other: 2450000 });
  await store.save('shifts', { id: 'ca2', date: today, type: 'bon', plotIds: ['ray'], materials: [], labor: [], other: 1000000 });
  await go('#chi-phi');
  const card = [...w.document.querySelectorAll('#view article')].find(a => /Theo lô/.test(a.textContent)).textContent;
  assert.doesNotMatch(card, /Ca làm không chọn lô\s*2/, 'không còn dòng Cả vườn riêng');
  assert.match(card, /Mảnh rẫy trên đồi.*1\.200 trụ.*2\.200\.000 đ/s, '1 tr của mảnh + 1,2 tr chia theo 1.200/2.450 trụ');
  assert.match(card, /Mảnh sau nhà.*800\.000 đ/s);
  assert.match(card, /Mảnh dưới suối.*450\.000 đ/s);
  assert.match(card, /Đã gồm chi phí Cả vườn \(2\.450\.000 đ, ca làm không chọn lô\), chia cho các lô theo số trụ/);
  const { plotRows } = await import('../js/views/costs.js');
  assert.equal(plotRows({ _all: 900 }).rows._all, undefined);
});

test('giao việc theo trụ cho "người làm mới" trùng tên: dùng người đã có', async () => {
  await store.save('workers', { id: 'tam', name: 'Anh Tám', phone: '', rate: 300000, rateKg: '' });
  openPost(S.plots.find(p => p.id === 'nha'), 3, 7); await tick();
  body().querySelector('[data-st="benh"]').click();
  const sel = body().querySelector('#po-worker');
  sel.value = '_new'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  body().querySelector('#po-newworker').value = '  anh tám ';
  body().querySelector('[data-save]').click(); await tick(50);
  assert.equal(S.workers.filter(x => /tám/i.test(x.name)).length, 1);
  assert.equal(S.posts.find(p => p.row === 3 && p.col === 7).workerId, 'tam');
});

test('Nhân công: thêm người trùng tên thì hỏi trước', async () => {
  await go('#nhan-cong');
  $('#view [data-new]').click(); await tick();
  body().querySelector('#w-name').value = 'Anh Tám';
  body().querySelector('[data-save]').click(); await tick();
  assert.ok($('#ask').open, 'hỏi trước khi thêm');
  assert.match($('#ask').textContent, /Đã có Anh Tám/);
  $('#ask [data-a="0"]').click(); await tick(30);
  assert.equal(S.workers.filter(x => x.name === 'Anh Tám').length, 1, 'bấm Thôi thì không thêm');
  $('#sheet [data-close]').click(); await tick();
});

test('nút Đồng bộ: đã tải file sao lưu gần đây thì không chấm cam', async () => {
  await store.setSettings({ fileBackupAt: 0 });
  await tick(30);
  assert.equal($('#syncTop').dataset.state, 'pending');
  await store.setSettings({ fileBackupAt: Date.now() });
  await tick(30);
  assert.equal($('#syncTop').dataset.state, 'ok');
  assert.match($('#syncTop').title, /Đã tải file sao lưu gần đây/);
});

test('thông báo dài: khung chữ nhật đủ rộng, hiện lâu hơn cho kịp đọc', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8').match(/\.toast\{[^}]*\}/)[0];
  assert.doesNotMatch(css, /border-radius:999px/, 'bo tròn 999px làm thông báo nhiều dòng thành vòng tròn');
  assert.match(css, /width:max-content/);
  const { toastMs } = await import('../js/ui.js');
  assert.equal(toastMs('Đã lưu'), 2800);
  const long = 'Đang tải file sao lưu. Cất vào Zalo hay Drive cho chắc. Nếu không thấy file, vào Cài đặt bấm "Chép dữ liệu".';
  assert.ok(toastMs(long) > 6000 && toastMs(long) <= 8000);
  assert.equal(toastMs('x'.repeat(500)), 8000);
});
