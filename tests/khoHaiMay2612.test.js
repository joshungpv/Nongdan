// Dùng thử 26/12/2026 mục 8: hai máy chung tài khoản cùng sửa một ca bón 6 bao NPK thì kho trừ hai lần (nhập 10 bao
// còn -2 bao). Nay dòng dùng kho có mã cố định theo ca và mặt hàng, và app soát lại sổ đã bị trừ hai lần.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, go } = env;
after(() => env.close());
const { today, uid } = await import('../js/util.js');
const { itemQty } = await import('../js/store.js');
const { useMoves, useId, fixUseMoves } = await import('../js/stockFix.js');
const t = today();
const fix = () => fixUseMoves(S, { save: store.save, remove: store.remove });

test('lưu ca hai lần (như hai máy): vẫn một dòng dùng kho, mã cố định', async () => {
  await tick(100);
  await go('#kho');
  await store.save('items', { id: 'npk', name: 'NPK 16-16-8', kind: 'phan', unit: 'bao' });
  await store.save('moves', { id: 'mua', itemId: 'npk', date: t, qty: 10, price: 6500000, kind: 'buy' });
  const sh = { id: 'bon', date: t, type: 'bon', plotIds: [], materials: [{ itemId: 'npk', qty: 6 }], labor: [], other: 0, photoIds: [] };
  await store.saveShift({ ...sh });
  await store.saveShift({ ...sh, note: 'sửa ghi chú' });
  const use = S.moves.filter(m => m.shiftId === 'bon');
  assert.equal(use.length, 1);
  assert.equal(use[0].id, useId('bon', 'npk'));
  assert.equal(itemQty('npk'), 4);
  assert.equal(useMoves({ id: 'x', date: t, materials: [{ itemId: 'a', qty: 1 }, { itemId: 'a', qty: 2 }] }).map(m => m.id).join(','), 'x~dung~a,x~dung~a~1', 'cùng mặt hàng hai dòng: hai mã khác nhau');
});

test('sổ đã bị trừ hai lần (hai dòng mã ngẫu nhiên): soát lại còn đúng 4 bao', async () => {
  await store.save('moves', { id: uid(), itemId: 'npk', date: t, qty: -6, price: 0, kind: 'use', shiftId: 'bon' });
  assert.equal(itemQty('npk'), -2, 'như máy chủ thử: còn -2 bao');
  const n = await fix();
  assert.ok(n > 0);
  assert.equal(itemQty('npk'), 4);
  assert.equal(S.moves.filter(m => m.shiftId === 'bon').length, 1);
  assert.equal(await fix(), 0, 'soát lần nữa không sửa gì');
});

test('ca đã xoá ở máy khác: dòng dùng kho còn sót thì bỏ; ca nhập Excel không trừ kho thì để nguyên', async () => {
  await store.save('moves', { id: 'sot', itemId: 'npk', date: t, qty: -2, price: 0, kind: 'use', shiftId: 'da-xoa' });
  await store.save('shifts', { id: 'excel', date: t, type: 'bon', plotIds: [], materials: [{ itemId: 'npk', qty: 3, cost: 0 }], labor: [], other: 0, photoIds: [], importId: 'i1' });
  await fix();
  assert.ok(!S.moves.some(m => m.id === 'sot'));
  assert.ok(!S.moves.some(m => m.shiftId === 'excel'), 'không tự trừ kho cho ca nhập "không trừ kho"');
  assert.equal(itemQty('npk'), 4);
  await tick(100);
  assert.deepEqual(env.errors, []);
});
