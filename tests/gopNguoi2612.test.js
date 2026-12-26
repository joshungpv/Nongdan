// Dùng thử 26/12/2026 mục 4: hai máy chung tài khoản cùng thêm "Anh Lộc" lúc một máy mất sóng, đồng bộ xong có hai
// Anh Lộc. Nhân công nhắc và có nút Gộp: công, tiền đã trả, việc theo trụ về một người, tổng nợ không đổi.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, view } = env;
after(() => env.close());
const { today } = await import('../js/util.js');
const { owedTotal, owed } = await import('../js/store.js');
const t = today();
const askYes = async () => { await tick(); const b = $('#ask [data-a="1"]'); assert.ok(b, 'có hỏi lại'); b.click(); await tick(150); };

test('hai Anh Lộc, hai Chị Hằng: Nhân công nhắc, bấm Gộp thì còn một người, tổng nợ giữ nguyên', async () => {
  await tick(100);
  await store.save('plots', { id: 'a', name: 'Lô nhà', crop: 'tieu', trees: 560, rows: 20, cols: 30 });
  await store.save('workers', { id: 'l1', name: 'Anh Lộc', phone: '', rate: 300000 });
  await store.save('workers', { id: 'h1', name: 'Chị Hằng', rate: 300000 });
  await store.save('workers', { id: 'l2', name: 'anh lộc ', phone: '0905000111', rateKg: 2000 });
  await store.save('workers', { id: 'h2', name: 'Chị Hằng' });
  await store.save('workers', { id: 'x', name: 'Anh Hai' });
  await store.save('shifts', { id: 'bon', date: t, type: 'bon', plotIds: [], materials: [], other: 0, photoIds: [],
    labor: [{ workerId: 'l1', by: 'cong', cong: 1, rate: 300000, amount: 300000 }, { workerId: 'h1', by: 'cong', cong: 1, rate: 300000, amount: 300000 }] });
  await store.save('shifts', { id: 'hai', date: t, type: 'thu', plotIds: ['a'], materials: [], other: 0, photoIds: [],
    labor: [{ workerId: 'l2', by: 'kg', cong: 700, rate: 2000, amount: 1400000 }, { workerId: 'h2', by: 'kg', cong: 700, rate: 2000, amount: 1400000 }] });
  await store.save('payments', { id: 'p1', workerId: 'l2', amount: 400000, date: t, note: '' });
  await store.save('posts', { id: 'a:3:4', plotId: 'a', row: 3, col: 4, status: 'benh', job: 'Phun thuốc gốc', workerId: 'l2', jobDone: false, log: [], photoIds: [] });
  const before = owedTotal();
  await go('#nhan-cong');
  assert.match(view(), /Có 2 người cùng tên Anh Lộc/);
  assert.match(view(), /Có 2 người cùng tên Chị Hằng/);
  assert.doesNotMatch(view(), /cùng tên Anh Hai/);
  $$('#view [data-merge]').find(b => /Anh Lộc/.test(b.textContent)).click();
  await askYes();
  const loc = S.workers.filter(w => /lộc/i.test(w.name));
  assert.equal(loc.length, 1, 'còn một Anh Lộc');
  const id = loc[0].id;
  assert.equal(loc[0].phone, '0905000111', 'lấy số điện thoại của người kia');
  assert.ok(S.shifts.every(s => s.labor.every(l => !['l1', 'l2'].includes(l.workerId) || l.workerId === id)));
  assert.equal(S.payments.find(p => p.id === 'p1').workerId, id, 'tiền đã trả về người được giữ');
  assert.equal(S.posts.find(x => x.id === 'a:3:4').workerId, id, 'việc theo trụ về người được giữ');
  assert.equal(owed(id), 300000 + 1400000 - 400000);
  assert.equal(owedTotal(), before, 'tổng nợ công không đổi');
  await go('#nhan-cong');
  assert.doesNotMatch(view(), /cùng tên Anh Lộc/);
  assert.match(view(), /cùng tên Chị Hằng/, 'Chị Hằng chưa gộp thì vẫn nhắc');
  assert.deepEqual(env.errors, []);
});

test('bấm Thôi thì không gộp', async () => {
  $('#view [data-merge]').click(); await tick();
  $('#ask [data-a="0"]').click(); await tick(100);
  assert.equal(S.workers.filter(w => w.name === 'Chị Hằng').length, 2);
  assert.deepEqual(env.errors, []);
});
