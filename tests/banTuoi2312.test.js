// Dùng thử 23/12/2026, vai bà Ba: bơ (Cây khác) bán ngay như lúc hái, không phơi.
// Trước đây app coi mọi nông sản không có chữ "tươi" là hàng khô nên ghi "1/2 lô đã phơi" cho bơ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, go } = env;
after(() => env.close());
const { today, addDays } = await import('../js/util.js');
const t = today();
const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -20), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: 'Phân', note: '', photoIds: [], recipeId: '', tanks: '' });
const thu = (id, plotId, product, qty) => store.save('sales', { id, kind: 'thu', date: addDays(t, -5), seasonId: 'v', plotIds: [plotId], product, qty });

test('bơ mới hái 1 trong 2 lô: tính theo lô đã hái, không nói "đã phơi"', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ 2026', from: addDays(t, -80), to: addDays(t, 280) });
  await store.save('plots', { id: 'b1', name: 'Bơ trên dốc', crop: 'khac', trees: 220 });
  await store.save('plots', { id: 'b2', name: 'Bơ đầu suối', crop: 'khac', trees: 90 });
  await store.save('plots', { id: 'cp', name: 'Cà phê nhà', crop: 'ca_phe', trees: 1100 });
  await shift('c1', ['b1'], 220000); await shift('c2', ['b2'], 90000); await shift('c3', ['cp'], 5000000);
  await thu('h1', 'b1', 'Bơ', 1200);
  await tick();
  await go('#thu-hoach');
  const v = env.view();
  assert.ok(v.includes('Làm ra mỗi ký Bơ tốn khoảng 183 đ (chi phí các lô đã hái). Tính đến nay: mới hái 1/2 lô.'), v.slice(0, 900));
  assert.ok(!/Bơ[^.]*đã phơi/.test(v) && !v.includes('1/2 lô đã phơi'), 'không nói bơ đã phơi');
});

test('sầu riêng 2 lô, mới hái 1 lô: cũng không nói "đã phơi"', async () => {
  await store.save('plots', { id: 's1', name: 'Sầu riêng A', crop: 'sau_rieng', trees: 100 });
  await store.save('plots', { id: 's2', name: 'Sầu riêng B', crop: 'sau_rieng', trees: 100 });
  await shift('c4', ['s1'], 1000000); await shift('c5', ['s2'], 1000000);
  await thu('h2', 's1', 'Sầu riêng', 2000);
  await tick();
  await go('#thu-hoach');
  const v = env.view();
  assert.ok(v.includes('Làm ra mỗi ký Sầu riêng tốn khoảng 500 đ (chi phí các lô đã hái). Tính đến nay: mới hái 1/2 lô.'), v.slice(0, 1200));
});
