// Dùng thử 29/12/2026, sổ 5 vụ: mở ca bón phân tháng 6/2021, không sửa gì, bấm Lưu thì tiền ca tăng 17%,
// vì vật tư tính lại theo giá phân mấy năm sau. Nay ca đã lưu giữ giá lúc ghi.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $ } = env;
after(() => env.close());
const { lineCosts } = await import('../js/matCost.js');

test('lineCosts: giữ giá cũ, đổi số lượng thì giữ giá mỗi đơn vị, dòng mới lấy giá kho', () => {
  const old = [{ itemId: 'npk', qty: 10, cost: 150000 }, { itemId: 'ure', qty: 5, cost: 0 }];
  const r = lineCosts(old, [{ itemId: 'npk', qty: 10 }, { itemId: 'ure', qty: 5 }, { itemId: 'kali', qty: 2 }], () => 20000);
  assert.deepEqual(r.map(l => l.cost), [150000, 100000, 40000]);
  assert.equal(lineCosts(old, [{ itemId: 'npk', qty: 4 }], () => 99)[0].cost, 60000);
});

test('mở ca cũ bấm Lưu: tiền vật tư không đổi dù sau đó phân lên giá', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  await store.save('items', { id: 'npk', name: 'NPK 16-16-8', kind: 'phan', unit: 'kg' });
  await store.savePurchase({ id: 'm1', date: '2021-05-03', dealerId: '', paidNow: 1500000 }, [{ itemId: 'npk', qty: 100, price: 1500000 }]);
  const sh = { id: 'c2021', date: '2021-06-22', type: 'bon', plotIds: ['p1'], weather: 'Nắng', materials: [{ itemId: 'npk', qty: 50 }], labor: [], other: 0, note: 'Bón NPK đợt 1', photoIds: [] };
  await store.saveShift(sh);
  assert.equal(store.byId('shifts', 'c2021').materials[0].cost, 750000);
  await store.savePurchase({ id: 'm2', date: '2026-05-03', dealerId: '', paidNow: 3900000 }, [{ itemId: 'npk', qty: 200, price: 3900000 }]);

  await env.go('#nhat-ky');
  $('#f-month').value = '2021-06'; $('#f-month').dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick();
  $('#view [data-shift="c2021"]').click(); await tick();
  $('#sheet [data-save]').click(); await tick(120);
  const saved = store.byId('shifts', 'c2021');
  assert.equal(saved.materials[0].cost, 750000, 'giữ giá lúc ghi');
  assert.equal(store.shiftTotal(saved), 750000);

  await store.saveShift({ ...saved, materials: [{ itemId: 'npk', qty: 60 }] });
  assert.equal(store.byId('shifts', 'c2021').materials[0].cost, 900000, 'thêm số lượng thì theo giá mỗi ký cũ');
  await store.saveShift({ id: 'c2026', date: '2026-06-22', type: 'bon', plotIds: ['p1'], materials: [{ itemId: 'npk', qty: 10 }], labor: [], other: 0, photoIds: [] });
  assert.ok(store.byId('shifts', 'c2026').materials[0].cost > 150000, 'ca mới lấy giá trong kho');
  assert.equal(S.moves.filter(m => m.shiftId === 'c2021').reduce((a, m) => a + m.qty, 0), -60, 'kho vẫn trừ đúng số lượng');
  await tick(100); // chờ màn vẽ lại xong trước khi đóng
});
