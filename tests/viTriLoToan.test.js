// Toán vị trí lô (js/geoGrid.js): dựng lưới hàng × trụ từ 3 trụ đo bằng GPS, tìm trụ gần chỗ đang đứng.
// Không cần màn hình: dựng một lô giả có hướng hàng xiên, khoảng cách biết trước, rồi đo ngược lại.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromXY, toXY, makeGrid, nearest, gridWarnings, plantedArea, average, fmtArea, fmtM, postLatLon } from '../js/geoGrid.js';

const O = { lat: 12.6876, lon: 108.0457 }; // một rẫy ở Đắk Lắk
// Lô 10 hàng × 20 trụ, hàng chạy hướng 30° so với hướng đông, trụ cách 3 m, hàng cách 3,5 m
const ang = 30 * Math.PI / 180;
const U = { x: 3 * Math.cos(ang), y: 3 * Math.sin(ang) }, V = { x: -3.5 * Math.sin(ang), y: 3.5 * Math.cos(ang) };
const at = (r, c, dx = 0, dy = 0) => fromXY(O, { x: (c - 1) * U.x + (r - 1) * V.x + dx, y: (c - 1) * U.y + (r - 1) * V.y + dy });
const g = { a: at(1, 1), b: at(1, 20), c: at(10, 1) };

test('đổi qua lại giữa toạ độ và mét', () => {
  const p = fromXY(O, { x: 100, y: -50 });
  const q = toXY(O, p);
  assert.ok(Math.abs(q.x - 100) < 0.01 && Math.abs(q.y + 50) < 0.01, JSON.stringify(q));
});

test('3 trụ góc dựng lại đúng khoảng cách trụ, hàng và góc vuông', () => {
  const G = makeGrid(g, 10, 20);
  assert.ok(G);
  assert.ok(Math.abs(G.postGap - 3) < 0.01, String(G.postGap));
  assert.ok(Math.abs(G.rowGap - 3.5) < 0.01, String(G.rowGap));
  assert.ok(Math.abs(G.angle - 90) < 0.1, String(G.angle));
  assert.deepEqual(gridWarnings(G), []);
  const p = postLatLon(G, 6, 13), want = at(6, 13);
  assert.ok(Math.abs(p.lat - want.lat) < 1e-7 && Math.abs(p.lon - want.lon) < 1e-7);
});

test('chưa đủ 3 trụ, hay lô một hàng thì chưa dựng lưới', () => {
  assert.equal(makeGrid({ a: g.a, b: g.b }, 10, 20), null);
  assert.equal(makeGrid(g, 1, 20), null);
  assert.equal(makeGrid({ a: g.a, b: g.b, c: g.a }, 10, 20), null, 'trụ đầu hàng cuối trùng trụ 1: không dựng');
});

test('đứng gần trụ nào thì báo trụ đó, kể cả GPS lệch dưới nửa khoảng trụ', () => {
  const G = makeGrid(g, 10, 20);
  let n = nearest(G, at(5, 12));
  assert.deepEqual([n.row, n.col, n.inside], [5, 12, true]);
  n = nearest(G, { ...at(5, 12, 0.9, -0.8), acc: 6 });
  assert.deepEqual([n.row, n.col, n.inside], [5, 12, true]);
  assert.equal(n.off, 2, 'GPS sai 6 m, trụ cách 3 m: có thể lệch 2 trụ');
  n = nearest(G, at(1, 1));
  assert.deepEqual([n.row, n.col], [1, 1]);
  n = nearest(G, at(10, 20));
  assert.deepEqual([n.row, n.col], [10, 20]);
});

test('đứng ngoài lô: báo ngoài lô và trụ sát mép gần nhất', () => {
  const G = makeGrid(g, 10, 20);
  const n = nearest(G, at(-3, 25));
  assert.equal(n.inside, false);
  assert.deepEqual([n.row, n.col], [1, 20]);
});

test('đứng nhầm trụ khi đo thì nhắc kiểm lại', () => {
  const G = makeGrid({ a: g.a, b: at(1, 2), c: g.c }, 10, 20); // đứng ở trụ 2 thay vì trụ cuối
  const w = gridWarnings(G);
  assert.ok(w.some(t => t.includes('Khoảng cách trụ tính ra 0,2 m')), w.join(' | '));
  const S = makeGrid({ a: g.a, b: g.b, c: at(1, 10, 0, 3) }, 10, 20); // hàng cuối đo lệch vào giữa hàng 1
  assert.ok(gridWarnings(S).some(t => t.includes('lệch nhau nhiều')));
});

test('diện tích trồng trừ chỗ trống', () => {
  const G = makeGrid(g, 10, 20);
  assert.ok(Math.abs(plantedArea(G, 10) - 190 * 10.5) < 0.5);
  assert.equal(fmtArea(1995), '1.995 m²');
  assert.equal(fmtArea(25300), '2,5 ha');
  assert.equal(fmtM(3), '3 m');
  assert.equal(fmtM(3.46), '3,5 m');
});

test('gộp các lần đọc GPS: lần sai số nhỏ nặng ký hơn', () => {
  const p = average([{ lat: 10, lon: 100, acc: 3 }, { lat: 10.001, lon: 100.001, acc: 30 }, { lat: NaN, lon: 1, acc: 5 }]);
  assert.equal(p.n, 2);
  assert.equal(p.acc, 3);
  assert.ok(p.lat < 10.00002, String(p.lat));
  assert.equal(average([]), null);
});
