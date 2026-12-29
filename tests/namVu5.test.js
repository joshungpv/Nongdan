// Dùng thử 29/12/2026, sổ 5 vụ: giá phân trong kho là trung bình mọi lần nhập từ năm đầu, nên phân dùng năm nay bị tính rẻ.
// Nay giá là bình quân của hàng đang còn (tính lại mỗi lần nhập), ca làm lấy giá tại ngày của ca.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, text, go } = env;
after(() => env.close());
const { stockPrice } = await import('../js/matCost.js');

test('stockPrice: bình quân hàng đang còn, theo ngày, kho âm và nhập không giá', () => {
  const m = [
    { itemId: 'a', date: '2021-05-01', qty: 100, price: 1000000 }, // 10.000 đ/kg
    { itemId: 'a', date: '2021-06-01', qty: -90 },
    { itemId: 'a', date: '2026-05-01', qty: 90, price: 1800000 } // 20.000 đ/kg
  ];
  assert.equal(stockPrice(m, 'a'), 19000, '10 kg cũ giá 10.000 và 90 kg mới giá 20.000');
  assert.equal(stockPrice(m, 'a', '2025-12-31'), 10000, 'giá tại một ngày chỉ tính tới ngày đó');
  assert.equal(stockPrice([...m, { itemId: 'a', date: '2026-05-01', qty: -50 }], 'a', '2026-05-01'), 19000, 'cùng ngày: nhập trước, dùng sau');
  const neg = [{ itemId: 'b', date: '2021-01-01', qty: 10, price: 100000 }, { itemId: 'b', date: '2021-02-01', qty: -30 }, { itemId: 'b', date: '2022-01-01', qty: 10, price: 300000 }];
  assert.equal(stockPrice(neg, 'b'), 30000, 'kho âm: tính lại từ lần nhập sau');
  assert.equal(stockPrice([{ itemId: 'c', date: '2021-01-01', qty: 5 }], 'c'), 0, 'chưa có giá nào');
  assert.equal(stockPrice([{ itemId: 'd', date: '2021-01-01', qty: 10, price: 100000 }, { itemId: 'd', date: '2021-02-01', qty: 10 }], 'd'), 10000, 'nhập không giá theo giá đang có');
});

test('ca làm lấy giá tại ngày của ca; Kho hiện giá bình quân trong kho', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  await store.save('items', { id: 'npk', name: 'NPK 16-16-8', kind: 'phan', unit: 'kg' });
  await store.savePurchase({ id: 'm1', date: '2021-05-03', dealerId: '', paidNow: 1500000 }, [{ itemId: 'npk', qty: 100, price: 1500000 }]);
  await store.saveShift({ id: 'c1', date: '2021-06-22', type: 'bon', plotIds: ['p1'], materials: [{ itemId: 'npk', qty: 90 }], labor: [], other: 0, photoIds: [] });
  await store.savePurchase({ id: 'm2', date: '2026-05-03', dealerId: '', paidNow: 3900000 }, [{ itemId: 'npk', qty: 200, price: 3900000 }]);
  // Ghi bù một ca năm 2021 sau khi đã nhập hàng 2026: vẫn tính giá năm 2021
  await store.saveShift({ id: 'c0', date: '2021-06-01', type: 'bon', plotIds: ['p1'], materials: [{ itemId: 'npk', qty: 5 }], labor: [], other: 0, photoIds: [] });
  assert.equal(store.byId('shifts', 'c0').materials[0].cost, 75000);
  await store.saveShift({ id: 'c2', date: '2026-06-22', type: 'bon', plotIds: ['p1'], materials: [{ itemId: 'npk', qty: 10 }], labor: [], other: 0, photoIds: [] });
  // Còn 5 kg giá 15.000 và 200 kg giá 19.500: bình quân khoảng 19.390 đ/kg
  assert.equal(store.byId('shifts', 'c2').materials[0].cost, 193902);
  await go('#kho'); await tick();
  assert.match(text($('#view')), /giá bình quân của hàng đang còn/);
  assert.doesNotMatch(text($('#view')), /giá nhập trung bình/);
  await tick(100);
});
