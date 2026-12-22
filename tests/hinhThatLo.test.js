// Sơ đồ trụ theo hình thật: lô đã đo vị trí thì vẽ các trụ đúng chỗ (bắc ở trên), chỗ trống bỏ trống,
// chạm trụ để ghi, hiện chỗ đang đứng, và xem cả vườn khi có từ hai lô đã đo.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, $$, go, text } = env;
after(() => env.close());
const { setPoint } = await import('../js/plotGeo.js');
// Hình SVG trong jsdom không có .click(): bắn sự kiện bấm như ngón tay chạm
const tap = el => el.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true }));
const { fromXY } = await import('../js/geoGrid.js');
const { pickAt, DOTS_MAX } = await import('../js/views/plotShape.js');
const { savePost } = await import('../js/posts.js');

const O = { lat: 12.6876, lon: 108.0457 };
const gps = { here: null, watches: new Map(), n: 0 };
Object.defineProperty(globalThis.navigator, 'geolocation', { configurable: true, value: {
  watchPosition(ok) { const id = ++gps.n; gps.watches.set(id, setInterval(() => gps.here && ok({ coords: { latitude: gps.here.lat, longitude: gps.here.lon, accuracy: 4 } }), 100)); return id; },
  clearWatch(id) { clearInterval(gps.watches.get(id)); gps.watches.delete(id); },
} });

// Lô rows × cols, trụ và hàng cách 3 m, trụ đầu hàng 1 ở (dx, dy) mét so với O
async function measured(p, dx = 0, dy = 0) {
  await store.save('plots', p);
  const at = (r, c) => ({ ...fromXY(O, { x: dx + (c - 1) * 3, y: dy + (r - 1) * 3 }), acc: 4, n: 10 });
  await setPoint(p, 'a', at(1, 1)); await setPoint(p, 'b', at(1, p.cols)); await setPoint(p, 'c', at(p.rows, 1));
}

test('lô đã đo: có nút Hình thật, vẽ mỗi trụ một chấm, chỗ trống không vẽ', async () => {
  await measured({ id: 'p1', name: 'Lô sau nhà', crop: 'tieu', rows: 8, cols: 12, trees: 96 });
  const p = store.byId('plots', 'p1');
  await savePost(p, 3, 4, { status: 'benh', note: 'Vàng lá' });
  await savePost(p, 1, 12, { status: 'trong' });
  await go('#so-do');
  assert.ok($('[data-geo-mode="shape"]'), 'có nút Hình thật');
  assert.equal($('[data-geo-mode="garden"]'), null, 'một lô đã đo thì chưa có Cả vườn');
  assert.ok($('.pmap'), 'mặc định vẫn là lưới');
  $('[data-geo-mode="shape"]').click(); await tick();
  assert.equal($('.pmap'), null);
  const svg = $('svg.pshape');
  assert.ok(svg, 'vẽ hình thật');
  const dots = ($('path.ps-dots').getAttribute('d').match(/h0/g) || []).length;
  assert.equal(dots, 94, '96 trụ, trừ 1 trụ bệnh vẽ riêng và 1 chỗ trống');
  const sick = $('.pshape circle[data-r="3"][data-c="4"]');
  assert.ok(sick?.getAttribute('class').includes('s-benh'), sick?.getAttribute('class'));
  assert.ok(text($('#view')).includes('Mỗi chấm là một trụ'));
});

test('chạm trụ trên hình để ghi; chạm chỗ khác thì lấy trụ gần nhất', async () => {
  tap($('.pshape circle[data-r="3"][data-c="4"]')); await tick();
  assert.match(text($('#sheet h2')), /Lô sau nhà · Hàng 3, trụ 4/);
  $('#sheet [data-close]').click(); await tick();
  const c = $('.pshape circle[data-r="3"][data-c="4"]');
  assert.deepEqual(pickAt(store.byId('plots', 'p1'), +c.getAttribute('cx') + 2, +c.getAttribute('cy') - 1), { row: 3, col: 4 });
  assert.equal(pickAt(store.byId('plots', 'p1'), 1, 1), null, 'chạm ra ngoài lô');
});

test('hiện chỗ đang đứng trên hình, bấm lần nữa thì thôi', async () => {
  gps.here = fromXY(O, { x: 6, y: 9 });
  $('[data-geo-me]').click(); await tick(250);
  assert.ok($('.pshape .ps-me'), 'có chấm chỗ đang đứng');
  assert.equal(gps.watches.size, 1);
  assert.ok(text($('[data-geo-me]')).includes('Thôi hiện chỗ tôi đứng'));
  $('[data-geo-me]').click(); await tick();
  assert.equal(gps.watches.size, 0);
  assert.equal($('.pshape .ps-me'), null);
});

test('hai lô đã đo: Cả vườn vẽ hai lô đúng chỗ, chạm lô để xem lô đó', async () => {
  await measured({ id: 'p2', name: 'Lô suối', crop: 'tieu', rows: 5, cols: 6, trees: 30 }, 0, 40);
  await go('#so-do');
  $('[data-geo-mode="garden"]').click(); await tick();
  const ps = $$('.pshape [data-plot]');
  assert.deepEqual(ps.map(g => g.dataset.plot).sort(), ['p1', 'p2']);
  const y = id => Math.min(...$(`.pshape [data-plot="${id}"] polygon`).getAttribute('points').split(' ').map(s => +s.split(',')[1]));
  assert.ok(y('p2') < y('p1'), 'lô suối ở phía bắc nên nằm trên');
  tap($('.pshape [data-plot="p2"] polygon')); await tick();
  assert.match($('svg.pshape').getAttribute('aria-label'), /Lô suối theo hình thật/);
});

test('về lại lưới; lô đổi số hàng sau khi đo thì chỉ có lưới', async () => {
  $('[data-geo-mode="grid"]').click(); await tick();
  assert.ok($('.pmap'));
  await store.save('plots', { ...store.byId('plots', 'p2'), rows: 6 });
  $('[data-geo-mode]')?.click(); await tick();
  assert.equal($('svg.pshape'), null);
  assert.ok($('.pmap'));
});

test('lô rất lớn chỉ vẽ trụ có ghi chép', async () => {
  const big = { id: 'p3', name: 'Lô lớn', crop: 'tieu', rows: 100, cols: 100, trees: 10000 };
  assert.ok(big.rows * big.cols > DOTS_MAX);
  await measured(big, 200, 0);
  await savePost(store.byId('plots', 'p3'), 50, 50, { status: 'chet' });
  const { shapeSvg } = await import('../js/views/plotShape.js');
  const svg = shapeSvg(store.byId('plots', 'p3'));
  assert.ok(!svg.includes('ps-dots'));
  assert.ok(svg.includes('data-r="50" data-c="50"'));
  await tick(100); // để màn vẽ lại xong trước khi đóng
});
