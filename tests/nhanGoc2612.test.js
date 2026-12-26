// Dùng thử 26/12/2026 mục 3: nhãn "Hàng 1, trụ 1" ở Hình thật nằm ra phía ngoài lô, không đè lên chấm trụ,
// không tràn khỏi khung vẽ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, go } = env;
after(() => env.close());
const { setPoint } = await import('../js/plotGeo.js');
const { fromXY } = await import('../js/geoGrid.js');
const { shapeSvg } = await import('../js/views/plotShape.js');

const O = { lat: 13.7, lon: 108.08 };
const lbl = svg => { const m = svg.match(/<text class="ps-lbl" x="([\d.]+)" y="([\d.]+)" text-anchor="(\w+)">([^<]*)<\/text>/); assert.ok(m, 'có nhãn'); return { x: +m[1], y: +m[2], anchor: m[3], t: m[4] }; };
const box = svg => { const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return { W: +m[1], H: +m[2] }; };

async function lot(id, rows, cols, xy) {
  await store.save('plots', { id, name: id, crop: 'tieu', rows, cols, trees: rows * cols });
  const p = S.plots.find(x => x.id === id);
  for (const [k, q] of Object.entries(xy)) await setPoint(p, /** @type {any} */ (k), { ...fromXY(O, q), acc: 4, n: 5 });
  return p;
}

test('hàng 1 ở phía bắc, trụ 1 ở phía tây: nhãn nằm trên lô, sát mép trái, đọc đủ chữ', async () => {
  await tick(100);
  await go('#so-do');
  const p = await lot('a', 20, 30, { a: { x: 0, y: 0 }, b: { x: 87, y: 0 }, c: { x: 0, y: -57 } });
  const svg = shapeSvg(p), L = lbl(svg), dots = [...svg.matchAll(/M([\d.]+) ([\d.]+)h0/g)].map(m => ({ x: +m[1], y: +m[2] }));
  const top = Math.min(...dots.map(d => d.y));
  assert.equal(L.t, 'Hàng 1, trụ 1');
  assert.ok(L.y < top, `nhãn (y=${L.y}) ở trên hàng trụ đầu (y=${top}), không đè chấm`);
  assert.equal(L.anchor, 'start', 'sát mép trái thì canh trái để không bị cắt chữ');
  assert.ok(L.x >= 4);
});

test('hàng 1 ở phía nam: nhãn nằm dưới lô, trong khung', async () => {
  const p = await lot('b', 10, 12, { a: { x: 0, y: 0 }, b: { x: 33, y: 0 }, c: { x: 0, y: 27 } });
  const svg = shapeSvg(p), L = lbl(svg), { H } = box(svg);
  const dots = [...svg.matchAll(/M([\d.]+) ([\d.]+)h0/g)].map(m => +m[2]);
  assert.ok(L.y > Math.max(...dots), 'nhãn dưới hàng trụ đầu');
  assert.ok(L.y <= H, 'không tràn khung');
  await tick(100);
  assert.deepEqual(env.errors, []);
});
