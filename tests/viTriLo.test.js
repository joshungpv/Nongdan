// Sơ đồ trụ: đo vị trí lô ở 3 trụ góc rồi "Tôi đang ở trụ nào?". Vị trí chỉ nằm trên máy, không vào sao lưu.
// GPS giả: watchPosition trả về chỗ `here` mỗi 100 ms cho tới khi clearWatch.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, view, text } = env;
after(() => env.close());
const db = await import('../js/db.js');
const { snapshot } = await import('../js/backup.js');
const { tuning } = await import('../js/plotGeo.js');
const { fromXY } = await import('../js/geoGrid.js');
tuning.seconds = 1;

const O = { lat: 12.6876, lon: 108.0457 };
// Lô 8 hàng × 12 trụ, hàng chạy theo hướng đông, trụ cách 3 m, hàng cách 3 m về phía bắc
const at = (r, c, dx = 0) => fromXY(O, { x: (c - 1) * 3 + dx, y: (r - 1) * 3 });
const gps = { here: null, acc: 4, deny: false, watches: new Map(), n: 0 };
Object.defineProperty(globalThis.navigator, 'geolocation', { configurable: true, value: {
  watchPosition(ok, fail) {
    const id = ++gps.n;
    if (gps.deny) { setTimeout(() => fail({ code: 1 }), 10); return id; }
    gps.watches.set(id, setInterval(() => gps.here && ok({ coords: { latitude: gps.here.lat, longitude: gps.here.lon, accuracy: gps.acc } }), 100));
    return id;
  },
  clearWatch(id) { clearInterval(gps.watches.get(id)); gps.watches.delete(id); },
} });

async function measureAt(k, pt) {
  gps.here = pt;
  $(`#sheet [data-m="${k}"]`).click();
  await tick(1400);
}

test('lô đã chia hàng: mời đo vị trí lô', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô sau nhà', crop: 'tieu', rows: 8, cols: 12, trees: 96 });
  await go('#so-do');
  assert.ok(view().includes('Đứng ở 3 trụ góc lô bấm đo'), view().slice(0, 400));
  $('[data-geo-measure]').click(); await tick();
  assert.match(text($('#sheet h2')), /Lô sau nhà: đo vị trí lô/);
  const items = $$('#sheet .list li').map(text);
  assert.equal(items.length, 3);
  assert.match(items[0], /Trụ đầu hàng 1.*Hàng 1, trụ 1/);
  assert.match(items[1], /Trụ cuối hàng 1.*Hàng 1, trụ 12/);
  assert.match(items[2], /Trụ đầu hàng cuối.*Hàng 8, trụ 1/);
  assert.ok(text($('#sheet')).includes('chỉ lưu trên máy này'));
});

test('đo đủ 3 trụ: lưu trên máy, tính khoảng cách và diện tích', async () => {
  await measureAt('a', at(1, 1));
  assert.ok(S.geo.p1?.a, 'đã lưu trụ đầu hàng 1');
  assert.ok(text($('#sheet [data-mstate]')).includes('Đã lưu trụ đầu hàng 1'), text($('#sheet [data-mstate]')));
  await measureAt('b', at(1, 12));
  await measureAt('c', at(8, 1));
  assert.ok(S.geo.p1.b && S.geo.p1.c);
  assert.ok(text($('#sheet')).includes('Đo xong: trụ cách nhau 3 m, hàng cách nhau 3 m'), text($('#sheet')));
  assert.equal(gps.watches.size, 0, 'đo xong thì thôi bắt GPS');
  const rec = await db.get('meta', 'geo');
  assert.ok(rec?.plots?.p1?.c, 'ghi xuống máy');
  assert.ok(!JSON.stringify(snapshot()).includes('"geo"'), 'không nằm trong file sao lưu, Google Sheets');
  $('#sheet [data-mdone]').click(); await tick(80);
  assert.ok(view().includes('trụ cách nhau 3 m, hàng cách nhau 3 m, diện tích trồng khoảng 864 m²'), view().slice(0, 600));
  assert.ok($('[data-geo-where]'), 'có nút Tôi đang ở trụ nào');
});

test('đi trong vườn: báo hàng, trụ gần nhất và mở trụ đó để ghi', async () => {
  gps.here = at(4, 7, 0.8); gps.acc = 4;
  $('[data-geo-where]').click(); await tick(250);
  assert.equal(text($('#sheet [data-where]')), 'Hàng 4, trụ 7');
  assert.equal(text($('#sheet [data-whereacc]')), 'GPS sai khoảng 4 m, có thể lệch 1 trụ');
  gps.here = at(6, 2);
  await tick(250);
  assert.equal(text($('#sheet [data-where]')), 'Hàng 6, trụ 2', 'đi tới đâu số đổi theo');
  $('#sheet [data-whereopen]').click(); await tick();
  assert.match(text($('#sheet h2')), /Lô sau nhà · Hàng 6, trụ 2/);
  assert.equal(gps.watches.size, 0, 'mở trụ thì thôi theo dõi GPS');
  $('#sheet [data-close]').click(); await tick();
});

test('đứng ngoài lô thì nói rõ', async () => {
  gps.here = fromXY(O, { x: -20, y: -15 });
  $('[data-geo-where]').click(); await tick(250);
  assert.equal(text($('#sheet [data-where]')), 'Ngoài lô, gần hàng 1, trụ 1');
  $('#sheet [data-close]').click(); await tick();
  assert.equal(gps.watches.size, 0, 'đóng tấm thì thôi theo dõi GPS');
});

test('trang Dữ liệu của bạn ghi vị trí trụ của lô', async () => {
  await go('#du-lieu');
  assert.ok(view().includes('Vị trí trụ của lô'));
  assert.ok(view().includes('Đã đo 1 lô'));
  assert.ok(view().includes('Xoá vị trí trụ của lô'));
});

test('đổi số hàng sau khi đo: nhắc đo lại', async () => {
  await store.save('plots', { ...store.byId('plots', 'p1'), rows: 9 });
  await go('#so-do');
  assert.ok(view().includes('Lô đã đổi số hàng hay số trụ sau khi đo'), view().slice(0, 500));
  assert.equal($('[data-geo-where]'), null);
  await store.save('plots', { ...store.byId('plots', 'p1'), rows: 8 });
  await tick();
});

test('máy chưa cho lấy vị trí: chỉ cách bật', async () => {
  await store.save('plots', { id: 'p2', name: 'Lô suối', crop: 'ca_phe', rows: 5, cols: 6, trees: 30 });
  const { openMeasure } = await import('../js/views/plotGeoView.js');
  gps.deny = true;
  openMeasure(store.byId('plots', 'p2')); await tick();
  assert.ok(text($('#sheet')).includes('Cây đầu hàng 1'), 'lô cà phê gọi là cây');
  $('#sheet [data-m="a"]').click(); await tick(200);
  assert.ok(text($('#sheet [data-mstate]')).includes('Máy chưa cho Nongdan lấy vị trí'), text($('#sheet [data-mstate]')));
  assert.equal(S.geo.p2, undefined);
  gps.deny = false;
  $('#sheet [data-close]').click(); await tick();
});

test('Xoá vị trí lô: xoá trên máy, sơ đồ và trụ đã ghi giữ nguyên', async () => {
  await go('#so-do');
  $('[data-geo-measure]').click(); await tick();
  $('#sheet [data-geo-clear]').click(); await tick();
  $('#ask [data-a="1"]').click(); await tick(80);
  assert.equal(S.geo.p1, undefined);
  assert.equal(await db.get('meta', 'geo'), undefined);
  assert.equal(store.byId('plots', 'p1').rows, 8);
  $('#sheet [data-mdone]').click(); await tick();
  assert.ok(view().includes('Đứng ở 3 trụ góc lô bấm đo'));
});
