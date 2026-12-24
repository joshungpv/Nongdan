// Dùng thử 23/12/2026, vai bà Ba: rẫy cà phê xen bơ. Làm cỏ Cả vườn 1,4 tr chia theo số cây thì lô cà phê 1 ha
// gánh gấp 5 lần lô bơ 1 ha, vì cây bơ to hơn cây cà phê nhiều. Vườn nhiều loại cây mà lô nào cũng ghi diện tích thì chia theo diện tích.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, go } = env;
after(() => env.close());
const { today, areaM2 } = await import('../js/util.js');
const t = today();

test('đọc diện tích ghi ở lô', () => {
  assert.deepEqual(['1 ha', '0,6 ha', '5.000 m2', '2500m²', '5 sào', ''].map(areaM2), [10000, 6000, 5000, 2500, 0, 0]);
});

test('vườn cà phê xen bơ, lô nào cũng có diện tích: chi phí Cả vườn chia theo diện tích', async () => {
  await store.save('plots', { id: 'cp', name: 'Cà phê nhà', crop: 'ca_phe', trees: 1100, area: '1 ha' });
  await store.save('plots', { id: 'b1', name: 'Bơ trên dốc', crop: 'khac', trees: 220, area: '1 ha' });
  await store.save('plots', { id: 'b2', name: 'Bơ đầu suối', crop: 'khac', trees: 90, area: '0,4 ha' });
  await store.saveShift({ id: 'co', date: t, type: 'co', plotIds: [], weather: '', materials: [], labor: [], other: 1200000, otherNote: 'Thuê máy cắt cỏ', note: '', photoIds: [], recipeId: '', tanks: '' });
  await tick();
  const sp = store.plotWeights(S.plots.map(p => p.id));
  assert.ok(sp.byArea && !sp.byTrees);
  assert.deepEqual(['cp', 'b1', 'b2'].map(id => Math.round(1200000 * sp.w[id])), [500000, 500000, 200000]);
  await go('#chi-phi');
  const v = env.view();
  assert.ok(v.includes('Cà phê nhà') && v.includes('500.000 đ') && v.includes('200.000 đ'), v.slice(0, 800));
  assert.ok(v.includes('chia cho các lô theo diện tích vì vườn có nhiều loại cây'));
});

test('có lô chưa ghi diện tích, hay vườn một loại cây: vẫn chia theo số cây như cũ', async () => {
  await store.save('plots', { ...S.plots.find(p => p.id === 'b2'), area: '' });
  await tick();
  let sp = store.plotWeights(S.plots.map(p => p.id));
  assert.ok(!sp.byArea && sp.byTrees);
  assert.equal(Math.round(1410 * sp.w.cp), 1100);
  sp = store.plotWeights(['cp']);
  assert.ok(!sp.byArea);
  await store.save('plots', { id: 'cp2', name: 'Cà phê sau', crop: 'ca_phe', trees: 500, area: '1 ha' });
  sp = store.plotWeights(['cp', 'cp2']);
  assert.ok(!sp.byArea && sp.byTrees, 'cùng là cà phê thì chia theo cây dù có diện tích');
  await tick();
});
