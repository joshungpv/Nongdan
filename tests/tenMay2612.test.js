// Dùng thử 26/12/2026 mục 5: nhiều máy chung một tài khoản. Mỗi máy đặt tên (VD "Máy anh Lộc"); ca làm, thu hoạch,
// trả công ghi ở máy đó kèm tên máy, Nhật ký hiện "ghi ở …", tên gửi lên máy chủ cho danh sách Máy đang đăng nhập.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, go, view } = env;
after(() => env.close());
const { myLabel, setMyLabel, deviceName, byWho } = await import('../js/cloudApi.js');
const { today } = await import('../js/util.js');
const t = today();
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';

test('chưa đặt tên: không ghi tên máy, tên phiên như cũ', async () => {
  await tick(100);
  assert.equal(myLabel(), '');
  assert.equal(deviceName(UA), 'Android · Chrome');
  const s = await store.save('shifts', { id: 's0', date: t, type: 'tuoi', plotIds: [], materials: [], labor: [], other: 0, photoIds: [] });
  assert.equal(s.by, undefined);
});

test('đặt tên máy: ca, thu hoạch ghi kèm tên, Nhật ký hiện, tên phiên đổi theo', async () => {
  assert.equal(setMyLabel('  Máy   anh Lộc '), 'Máy anh Lộc');
  assert.equal(deviceName(UA), 'Máy anh Lộc · Android');
  await store.save('shifts', { id: 's1', date: t, type: 'bon', plotIds: [], materials: [], labor: [], other: 50000, photoIds: [] });
  await store.save('sales', { id: 'h1', kind: 'thu', date: t, plotIds: [], product: 'Tiêu tươi', qty: 100 });
  await store.save('workers', { id: 'w', name: 'Anh Hai' });
  assert.equal(S.shifts.find(x => x.id === 's1').by, 'Máy anh Lộc');
  assert.equal(S.sales.find(x => x.id === 'h1').by, 'Máy anh Lộc');
  assert.equal(S.workers.find(x => x.id === 'w').by, undefined, 'danh mục người làm không ghi tên máy');
  await go('#nhat-ky');
  assert.match(view(), /ghi ở Máy anh Lộc/);
  assert.equal(byWho(S.shifts.find(x => x.id === 's1')), ' (Máy anh Lộc)');
  assert.equal(byWho({}), '');
  setMyLabel('');
  assert.equal(myLabel(), '');
  assert.deepEqual(env.errors, []);
});
