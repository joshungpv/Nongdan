// Đo 1, 100, 1.000 vườn (21/12/2026). Sửa: đồng bộ không ngừng giữa chừng và báo tiến độ; ô tìm lô khi nhiều lô;
// xếp lô theo số (Vườn 2 trước Vườn 10); sổ lớn: Nhật ký hiện từng 100 ca, Chi phí hiện 20 lô đầu, Cài đặt có ô tìm lô.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { fakeServer } from './fakeServer.js';

const srv = fakeServer();
let hook = null; // thay chỗ máy chủ giả trong một bài thử
const env = await setup({ api: (u, o) => (hook || srv.fetch)(u, o) });
const { w, store, $, tick, text, view, go, set } = env;
const cloud = await import('../js/cloud.js');
const { openShift } = await import('../js/views/shiftForm.js');
const { fold } = await import('../js/views/plotPick.js');
after(() => env.close());
const all = sel => [...w.document.querySelectorAll(sel)];
const names = sel => all(sel).map(b => b.textContent.trim());
const type = async (q, v) => { set(q, v); q.dispatchEvent(new w.Event('input')); await tick(); };

test('tên lô xếp theo số: Vườn 2 đứng trước Vườn 10', async () => {
  await tick(100);
  for (const n of [10, 2, 1, 100, 11, 3]) await store.save('plots', { id: 'v' + n, name: `Vườn ${n} - Lô A`, crop: 'tieu', trees: 400 });
  assert.deepEqual(store.sorted('plots').map(p => p.name), [1, 2, 3, 10, 11, 100].map(n => `Vườn ${n} - Lô A`));
});

test('ít lô (12 trở xuống): form ca hiện đủ nút lô, không có ô tìm', async () => {
  openShift(null, { type: 'phun' }); await tick();
  assert.equal($('#sheet [data-plotq]'), null);
  assert.equal(all('#sheet [data-plot]').length, 7, '6 lô và nút Cả vườn');
  $('#sheet [data-close]').click(); await tick();
});

test('nhiều lô: form ca có ô tìm, gõ không dấu vẫn ra, lô đã chọn vẫn giữ khi tìm lô khác', async () => {
  for (let n = 1; n <= 40; n++) await store.save('plots', { id: 'k' + n, name: `Khu Đông ${n}`, crop: 'tieu', trees: 300 });
  openShift(null, { type: 'phun' }); await tick();
  const q = $('#sheet [data-plotq="data-plot"]');
  assert.ok(q, 'có ô tìm lô');
  assert.ok(all('#sheet [data-plot]').length <= 31, 'không bày hết 46 nút');
  assert.match(text($('#sheet [data-plotlist]')), /Có 46 lô\. Gõ tên lô để tìm/);
  await type(q, 'khu dong 1');
  assert.deepEqual(names('#sheet [data-plot]').slice(1, 4), ['Khu Đông 1', 'Khu Đông 10', 'Khu Đông 11'], 'gõ không dấu, xếp theo số');
  $('#sheet [data-plot="k12"]').click(); await tick();
  await type(q, 'vuon 100');
  const shown = names('#sheet [data-plot]');
  assert.ok(shown.includes('Khu Đông 12'), 'lô đã chọn vẫn hiện');
  assert.ok(shown.includes('Vườn 100 - Lô A'));
  assert.equal($('#sheet [data-plot="k12"]').getAttribute('aria-pressed'), 'true');
  await type(q, 'không có lô này');
  assert.match(text($('#sheet [data-plotlist]')), /Không có lô nào khớp/);
  $('#sheet [data-close]').click(); await tick();
  assert.equal(fold('Đắk Lắk  Lô 3'), 'dak lak lo 3');
});

test('Cài đặt: nhiều lô thì có ô tìm, chỉ hiện 30 lô một lúc', async () => {
  await go('#cai-dat');
  const q = $('#plot-q');
  assert.ok(q, 'có ô tìm lô');
  assert.match(view(), /Đang hiện 30\/46 lô/);
  await type(q, 'vuon 1');
  assert.match(view(), /Vườn 10 - Lô A/);
  assert.doesNotMatch(view(), /Khu Đông 5\b/);
});

test('Nhật ký sổ lớn: hiện 100 ca, bấm Xem thêm thì hiện tiếp', async () => {
  await store.quietly(async () => {
    for (let i = 0; i < 230; i++) await store.save('shifts', { id: 'c' + i, date: `2026-12-${String(1 + (i % 20)).padStart(2, '0')}`, type: 'tuoi', plotIds: ['k' + (1 + (i % 40))], labor: [], materials: [] });
  });
  await go('#nhat-ky');
  assert.match(view(), /Xem thêm \(còn 130 ca\)/);
  $('#view [data-more]').click(); await tick();
  assert.match(view(), /Xem thêm \(còn 30 ca\)/);
});

test('Chi phí: phần Theo lô hiện 20 lô đầu, bấm thì hiện hết', async () => {
  await store.quietly(async () => {
    for (let n = 1; n <= 30; n++) await store.save('shifts', { id: 'cp' + n, date: '2026-12-15', type: 'phun', plotIds: ['k' + n], labor: [], materials: [], other: 100000 * n });
  });
  await go('#chi-phi');
  const b = $('#view [data-allplots]');
  assert.ok(b, 'có nút xem hết');
  assert.match(text(b), /Xem hết \d+ lô/);
  b.click(); await tick();
  assert.equal($('#view [data-allplots]'), null);
});

test('đồng bộ nhiều thay đổi: báo đã gửi bao nhiêu, sửa trong lúc đang gửi thì gửi tiếp ngay, không nằm chờ', async () => {
  const seen = [];
  const real = srv.fetch;
  let hold = null;
  hook = async (url, opt) => {
    if (String(url).includes('sync/push')) {
      seen.push(cloud.progressText());
      if (hold) { const h = hold; hold = null; await h(); }
    }
    return real(url, opt);
  };
  const r = await real('http://x/api/auth/signup', { method: 'POST', body: JSON.stringify({ phone: '0912000111', password: 'tieu12345', name: 'Ba', consent: true }) });
  const { token, user } = await r.json();
  await store.quietly(async () => {
    for (let i = 0; i < 400; i++) await store.save('shifts', { id: 'd' + i, date: '2026-10-01', type: 'tuoi', plotIds: ['k1'], labor: [], materials: [] });
  });
  // Lượt đầu hơn 500 thay đổi, chia nhiều đợt; đang gửi đợt đầu thì người dùng sửa một lô
  hold = async () => { await store.save('plots', { ...store.byId('plots', 'k5'), name: 'Khu Đông 5 (đã sửa)' }); };
  await cloud.begin(token, user, 'upload');
  assert.match(seen[0], /Đang gửi lên tài khoản: 0\/\d+ thay đổi/);
  assert.match(seen[1], /Đang gửi lên tài khoản: 500\/\d+ thay đổi/);
  for (let i = 0; i < 40 && srv.get('plots', 'k5')?.data?.name !== 'Khu Đông 5 (đã sửa)'; i++) await tick(100);
  assert.equal(srv.get('plots', 'k5').data.name, 'Khu Đông 5 (đã sửa)', 'bản sửa giữa chừng đã lên tài khoản mà không cần bấm Đồng bộ');
  for (let i = 0; i < 40 && cloud.getStatus().pending; i++) await tick(100);
  assert.equal(cloud.getStatus().pending, 0);
  hook = null;
});
