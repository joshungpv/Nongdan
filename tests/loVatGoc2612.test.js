// Dùng thử 26/12/2026 mục 2: lô vạt góc. Góc hàng cuối trụ 1 là Chỗ trống thì app không bảo đứng ở đó nữa mà lấy
// trụ có thật gần góc nhất cùng hàng, hay để người dùng chọn trụ khác; lưới tính theo đúng trụ đã đứng.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, text, set } = env;
after(() => env.close());
const { tuning, gridOf } = await import('../js/plotGeo.js');
const { fromXY, makeGrid, nearest } = await import('../js/geoGrid.js');
const { savePost } = await import('../js/posts.js');
tuning.seconds = 1;

const O = { lat: 13.703, lon: 108.082 };
// Lô 12 hàng × 25 trụ, trụ cách 3 m về phía đông, hàng cách 3,5 m về phía nam
const at = (r, c) => fromXY(O, { x: (c - 1) * 3, y: -(r - 1) * 3.5 });
const gps = { here: null, watches: new Map(), n: 0 };
Object.defineProperty(globalThis.navigator, 'geolocation', { configurable: true, value: {
  watchPosition(ok) { const id = ++gps.n; gps.watches.set(id, setInterval(() => gps.here && ok({ coords: { latitude: gps.here.lat, longitude: gps.here.lon, accuracy: 4 } }), 100)); return id; },
  clearWatch(id) { clearInterval(gps.watches.get(id)); gps.watches.delete(id); },
} });
const measureAt = async (k, pt) => { gps.here = pt; $(`#sheet [data-m="${k}"]`).click(); await tick(1400); };

test('toán: đo ở trụ khác góc vẫn ra đúng lưới', () => {
  const g = { a: { ...at(1, 1) }, b: { ...at(1, 25) }, c: { ...at(12, 4), r: 12, c: 4 } };
  const G = makeGrid(g, 12, 25);
  assert.ok(G);
  assert.ok(Math.abs(G.postGap - 3) < 0.01 && Math.abs(G.rowGap - 3.5) < 0.01, `${G.postGap} ${G.rowGap}`);
  assert.ok(Math.abs(G.angle - 90) < 0.5);
  const n = nearest(G, at(12, 21));
  assert.deepEqual([n.row, n.col, n.inside], [12, 21, true]);
  // cả trụ đầu hàng 1 cũng không ở góc
  const G2 = makeGrid({ a: { ...at(1, 3), r: 1, c: 3 }, b: { ...at(1, 24), r: 1, c: 24 }, c: { ...at(12, 5), r: 12, c: 5 } }, 12, 25);
  const n2 = nearest(G2, at(6, 10));
  assert.deepEqual([n2.row, n2.col], [6, 10]);
  assert.ok(Math.abs(G2.origin.lat - O.lat) < 1e-7 && Math.abs(G2.origin.lon - O.lon) < 1e-7, 'gốc lưới là chỗ hàng 1 trụ 1');
});

test('góc là chỗ trống: tấm đo bảo đứng ở trụ có thật gần nhất, đo xong lưới đúng', async () => {
  await tick(100);
  await store.save('plots', { id: 's', name: 'Lô suối', crop: 'tieu', rows: 12, cols: 25, trees: 294 });
  const p = S.plots.find(x => x.id === 's');
  for (const [r, c] of [[12, 1], [12, 2], [12, 3], [11, 1]]) await savePost(p, r, c, { status: 'trong' });
  await go('#so-do');
  $('[data-geo-measure]').click(); await tick();
  const items = $$('#sheet .list li').map(text);
  assert.match(items[2], /Hàng 12, trụ 4 \(trụ 1 là chỗ trống\)/, items[2]);
  assert.match(items[0], /Hàng 1, trụ 1 ·/, 'góc có trụ thì giữ như cũ');
  await measureAt('a', at(1, 1));
  await measureAt('b', at(1, 25));
  await measureAt('c', at(12, 4));
  assert.match(text($('#sheet [data-mstate]')), /Đã lưu trụ ở hàng 12, trụ 4/);
  assert.match(text($('#sheet')), /trụ cách nhau 3 m, hàng cách nhau 3,5 m/);
  assert.deepEqual([S.geo.s.c.r, S.geo.s.c.c], [12, 4]);
  const n = nearest(gridOf(p), at(12, 21));
  assert.deepEqual([n.row, n.col], [12, 21], 'đứng ở trụ 21 thì app báo trụ 21, không lệch');
  assert.deepEqual(env.errors, []);
});

test('tự chọn trụ khác: đổi trụ đã đo thì phải đo lại trụ đó', async () => {
  $('#sheet [data-other="b"]').click(); await tick();
  const inp = $('#sheet [data-col="b"]');
  assert.ok(inp, 'có ô chọn trụ');
  set(inp, '22'); inp.dispatchEvent(new Event('change', { bubbles: true })); await tick(50);
  assert.ok(!S.geo.s.b, 'trụ cuối hàng 1 cũ bỏ đi');
  assert.match(text($('#sheet [data-mstate]')), /bấm Đo để đo lại/);
  assert.match($$('#sheet .list li').map(text)[1], /Hàng 1, trụ 22 \(thay trụ 25\)/);
  await measureAt('b', at(1, 22));
  assert.deepEqual([S.geo.s.b.r, S.geo.s.b.c], [1, 22]);
  const n = nearest(gridOf(S.plots.find(x => x.id === 's')), at(7, 13));
  assert.deepEqual([n.row, n.col], [7, 13]);
  // trùng trụ với trụ đầu hàng 1 thì không nhận
  $('#sheet [data-other="b"]').click(); await tick();
  const i2 = $('#sheet [data-col="b"]'); set(i2, '1'); i2.dispatchEvent(new Event('change', { bubbles: true })); await tick(50);
  assert.match(text($('#sheet [data-mstate]')), /phải khác nhau/);
  assert.ok(S.geo.s.b, 'giữ trụ đã đo');
  assert.deepEqual(env.errors, []);
});
