// Dùng thử lượt 2 (22/12/2026, rẫy cà phê xen tiêu, không tài khoản): xoá vườn mẫu giữ phần tự ghi,
// vụ cà phê theo niên vụ 1/10 – 30/9, chi phí Cả vườn chia cho cả lô trồng xen, bước Sơ đồ trụ không tự gạch.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, $, tick, view, go } = env;
after(() => env.close());
const today = new Date().toISOString().slice(0, 10);

test('xoá vườn mẫu: giữ lô tự thêm, bỏ ca làm ghi trên lô mẫu', async () => {
  await tick(100);
  await go('#hom-nay');
  $('#view [data-sample]').click(); await tick(400);
  assert.ok(S.settings.sample && S.settings.sampleIds?.plots?.length === 3);
  const loA = S.plots.find(p => p.name === 'Lô A').id;
  await store.save('plots', { id: 'that', name: 'Rẫy cô Sáu', crop: 'ca_phe', trees: 600 });
  await store.save('shifts', { id: 'catren-mau', date: today, type: 'tuoi', plotIds: [loA], materials: [], labor: [], other: 50000 });
  await go('#cai-dat');
  $('#view [data-wipe]').click(); await tick(30);
  const msg = $('#ask').textContent;
  assert.match(msg, /Phần bạn tự ghi \(1 lô\) được giữ lại/);
  assert.match(msg, /1 mục bạn ghi trên lô, mặt hàng, người làm mẫu sẽ xoá theo/);
  $('#ask [data-a="1"]').click(); await tick(400);
  assert.deepEqual(S.plots.map(p => p.name), ['Rẫy cô Sáu']);
  assert.equal(S.shifts.length, 0);
  assert.equal(S.items.length, 0, 'kho mẫu đã xoá');
  assert.equal(S.settings.sample, false);
  assert.ok(S.guide.length > 0, 'cẩm nang vẫn còn');
});

test('vụ cà phê gợi ý theo niên vụ: thêm vụ ngày 22/12 ra 1/10 năm nay tới 30/9 năm sau', async () => {
  const { seasonGuess } = await import('../js/views/settings.js');
  assert.deepEqual(seasonGuess('ca_phe', '2026-12-22'), { name: 'Vụ cà phê 2026–2027', from: '2026-10-01', to: '2027-09-30' });
});

test('rẫy cà phê xen tiêu: chi phí Cả vườn chia cho cả lô tiêu, hai màn cùng số', async () => {
  for (const x of [...S.plots]) await store.remove('plots', x.id);
  await store.save('plots', { id: 'cf', name: 'Cà phê rẫy nhà', crop: 'ca_phe', trees: 900 });
  await store.save('plots', { id: 'tx', name: 'Tiêu xen rẫy nhà', crop: 'tieu', trees: 300 });
  const y = today.slice(0, 4);
  await store.save('seasons', { id: 'v', name: 'Vụ thử', from: `${y}-01-01`, to: `${y}-12-31` });
  await store.save('shifts', { id: 'bon', date: today, type: 'bon', plotIds: [], materials: [], labor: [], other: 4000000 });
  await store.save('shifts', { id: 'hai', date: today, type: 'thu', plotIds: ['cf'], materials: [], labor: [], other: 1000000 });
  await store.save('sales', { id: 'h1', kind: 'thu', date: today, seasonId: 'v', plotIds: ['cf'], product: 'Cà phê tươi', qty: 1000 });
  const { seasonReport } = await import('../js/sales.js');
  const r = seasonReport(S.seasons.find(s => s.id === 'v'));
  const cf = r.plots.find(p => p.id === 'cf'), tx = r.plots.find(p => p.id === 'tx');
  assert.equal(Math.round(cf.cost), 4000000, 'cà phê: 1 tr ca hái + 3/4 của 4 tr');
  assert.equal(Math.round(tx.cost), 1000000, 'tiêu xen: 1/4 của 4 tr');
  assert.equal(r.shared, 0);
  assert.equal(Math.round(r.crops.find(g => g.crop === 'ca_phe').costPerKg), 4000, 'giá thành cà phê 4.000 đ/kg');
  await go('#chi-phi');
  const card = [...w.document.querySelectorAll('#view article')].find(a => /Theo lô/.test(a.textContent)).textContent;
  assert.match(card, /Cà phê rẫy nhà.*4\.000\.000 đ/s);
  assert.match(card, /Tiêu xen rẫy nhà.*1\.000\.000 đ/s);
  assert.match(card, /chia cho các lô theo số cây, trụ/);
  await go('#thu-hoach');
  assert.match(view(), /theo số cây, trụ/);
});

test('thẻ Vườn mới: chưa vẽ sơ đồ thì bước Sơ đồ trụ không bị gạch, không bắt buộc', async () => {
  await store.setSettings({ setupHidden: false });
  await go('#hom-nay');
  const card = $('#view .setup-card');
  assert.ok(card, 'thẻ còn hiện vì còn bước chưa làm');
  const li = [...card.querySelectorAll('li')].find(l => /Vẽ sơ đồ trụ \(không bắt buộc\)/.test(l.textContent));
  assert.ok(li && !li.classList.contains('done'));
  assert.ok(li.querySelector('a[href="#so-do"]'));
  // Làm xong các bước bắt buộc thì thẻ thôi hiện dù chưa vẽ sơ đồ
  await store.save('plans', { id: 'p1', date: today, type: 'bon', title: 'Bón', plotIds: [], materials: [], labor: 0, other: 0, note: '', shiftId: '' });
  await store.save('items', { id: 'i1', name: 'NPK', kind: 'phan', unit: 'kg' });
  await store.save('workers', { id: 'w1', name: 'Chị Lan', phone: '', rate: 300000, rateKg: '' });
  await go('#hom-nay');
  assert.equal($('#view .setup-card'), null);
});
