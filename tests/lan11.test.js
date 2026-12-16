// Sửa sau lần dùng thử 11 trên v29 (vườn tiêu): báo dùng quá kho ngay khi gõ, ô "công" không bị cắt chữ,
// Nhật ký có cả tháng năm trước, nhập Excel ghép hai lô vào một lô hiện gọn, giá thành mỗi ký khô chỉ lấy
// phần tiêu tươi đã phơi và chia chi phí Cả vườn theo số gốc, lời theo lô ghi rõ là ước tính.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, go, set, fire } = env;
after(() => env.close());
const { today, addDays } = await import('../js/util.js');
const { openShift } = await import('../js/views/shiftForm.js');
const t = today();

test('gõ số lượng vật tư quá số trong kho thì báo ngay dưới dòng, chưa cần bấm Lưu', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô đồi', crop: 'tieu', trees: 400 });
  await store.save('items', { id: 'th', name: 'Thuốc rệp', kind: 'thuoc', unit: 'chai', min: '' });
  await store.save('moves', { id: 'm0', itemId: 'th', date: addDays(t, -5), qty: 3, price: 300000, kind: 'open' });
  openShift(null, { type: 'phun' }); await tick();
  $('#sheet [data-add-m]').click(); await tick();
  set($('#sheet [data-m="itemId"]'), 'th'); await tick();
  const qty = $('#sheet [data-m="qty"]');
  const warn = () => $('#sheet [data-over="0"]');
  assert.ok(warn().hidden, 'chưa gõ số lượng thì chưa báo');
  qty.value = '5'; fire(qty, 'input'); await tick();
  assert.ok(!warn().hidden, 'gõ quá kho là báo ngay');
  assert.ok(warn().textContent.includes('Kho chỉ còn 3 chai, ca này dùng 5 chai'), warn().textContent);
  qty.value = '2'; fire(qty, 'input'); await tick();
  assert.ok(warn().hidden, 'sửa lại trong số kho thì hết báo');
  $('#sheet').close();
});

test('ô chọn trả theo công hay ký bớt lề trong để chữ "công" không bị cắt', () => {
  const css = fs.readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  assert.match(css, /\.line\.lab>\[data-l=by\]\{padding-left:6px;padding-right:4px\}/);
});

test('Nhật ký: danh sách tháng có từ tháng 1 năm trước tới nay', async () => {
  const { months } = await import('../js/views/shifts.js');
  const [y, m] = t.split('-').map(Number);
  const list = months();
  assert.ok(list.includes(`${y - 1}-01`), 'có tháng 1 năm trước');
  assert.ok(list.includes(`${y - 1}-12`), 'có tháng 12 năm trước');
  assert.ok(list.length >= 12 + m);
  assert.equal(list[0], t.slice(0, 7), 'tháng này đứng đầu');
});

test('nhập Excel: hai lô trong file ghép vào cùng một lô thì chỉ ghi lô đó một lần, câu "chưa có trong app" đổi theo', async () => {
  const imp = await import('../js/importer.js');
  const { plotMapHtml } = await import('../js/importExtra.js');
  const rows = [['Ngày', 'Lô', 'Nội dung', 'Số tiền'], ['01/12/2026', 'Lô 1, Lô 3', 'Xăng máy bơm', '150000']];
  const map = imp.guessMap(rows[0], 'other');
  let pv = imp.preview(rows, 0, 'other', map, {});
  const keys = [...pv.filePlots.keys()];
  assert.equal(keys.length, 2);
  assert.ok(plotMapHtml(pv, {}).includes('2 lô trong file chưa có trong app'));
  const plotMap = Object.fromEntries(keys.map(k => [k, 'p1']));
  pv = imp.preview(rows, 0, 'other', map, { plotMap });
  assert.deepEqual(pv.groups[0].plots, ['Lô đồi'], 'không hiện "Lô đồi, Lô đồi"');
  const html = plotMapHtml(pv, plotMap);
  assert.ok(!html.includes('chưa có trong app'), 'đã ghép hết thì thôi báo chưa có');
  assert.ok(html.includes('đã ghép hết vào lô đang có'));
  assert.ok(plotMapHtml(pv, { [keys[0]]: 'p1' }).includes('1 lô trong file chưa có trong app'), 'còn một lô chưa ghép');
});

test('giá thành mỗi ký khô: lô phơi một phần chỉ lấy phần đã phơi, chi phí Cả vườn chia theo số gốc; lời theo lô ghi là ước', async () => {
  const sales = await import('../js/sales.js');
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 100) });
  await store.save('plots', { id: 'p2', name: 'Lô 1', crop: 'tieu', trees: 100 });
  for (const s of [...S.moves]) await store.remove('moves', s.id);
  const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -60), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await shift('a', ['p1'], 8000000); await shift('b', ['p2'], 2000000); await shift('c', [], 1000000);
  // Lô đồi: hái 800 kg tươi, mới phơi 500 kg ra 160 kg khô. Lô 1: hái 300 kg tươi, chưa phơi.
  await store.save('sales', { id: 'h1', kind: 'thu', date: addDays(t, -20), product: 'Tiêu tươi', qty: 800, plotIds: ['p1'], seasonId: 'v' });
  await store.save('sales', { id: 'd1', kind: 'phoi', date: addDays(t, -10), from: 'Tiêu tươi', fromQty: 500, product: 'Tiêu khô', qty: 160, plotIds: ['p1'], seasonId: 'v' });
  await store.save('sales', { id: 'h2', kind: 'thu', date: addDays(t, -2), product: 'Tiêu tươi', qty: 300, plotIds: ['p2'], seasonId: 'v' });
  await store.save('sales', { id: 'b1', kind: 'ban', date: addDays(t, -1), product: 'Tiêu khô', qty: 100, price: 150000, paid: 15000000, buyer: 'Thương lái Năm', seasonId: 'v' });
  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v'));
  const g = r.crops.find(x => x.crop === 'tieu');
  assert.equal(g.main.product, 'Tiêu khô');
  // (8 tr của Lô đồi + 1 tr Cả vườn × 400/500 gốc) × 500/800 kg tươi đã phơi = 5,5 tr cho 160 kg khô
  assert.equal(Math.round(g.perKgCost), 5500000);
  assert.equal(Math.round(g.costPerKg), Math.round(5500000 / 160));
  assert.deepEqual(g.partial, { done: 1, part: 1, of: 2, dry: true });
  assert.ok(g.spread);
  await go('#thu-hoach');
  const v = env.view();
  assert.ok(v.includes('1/2 lô đã phơi, trong đó 1 lô mới phơi một phần') && v.includes('Phần tươi chưa phơi chưa tính vào'), v);
  assert.ok(v.includes('Chi phí Cả vườn đã chia cho các lô theo số trụ'));
  assert.ok(v.includes('Ước lời'), 'lời theo lô ghi là ước');
  assert.ok(!/<span class="end good">Lời /.test($('#view').innerHTML), 'không ghi "Lời" trơn ở từng lô');
  assert.ok(v.includes('kể cả số ký chưa bán') && v.includes('60 kg Tiêu khô'), 'nói rõ số ký chưa bán');
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
