// Sửa sau lần dùng thử 10 trên v27 (vào như người mới, vườn tiêu): xoá toàn bộ xoá cả cài đặt,
// ca dùng quá kho hỏi trước, giá vốn mỗi ký khô chỉ lấy lô đã phơi, vườn 1 lô chọn sẵn lô đó,
// và 10 chỗ nhỏ (vụ theo cây, thẻ trái nuôi, kế hoạch mẫu, đơn vị, ô tiền, bản mới, thời tiết, màn chào, ghép lô khi nhập).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, $$, go, set } = env;
after(() => env.close());
const sheetText = () => env.text($('#sheet'));
const askText = () => env.text($('#ask'));
const answer = async ok => { $(`#ask [data-a="${ok ? 1 : 0}"]`).click(); await tick(40); };
const { today, addDays, groupMoney } = await import('../js/util.js');
const { openShift } = await import('../js/views/shiftForm.js');
const t = today();

test('màn chào nói tới thu hoạch, tiền bán và lời lỗ', async () => {
  await go('#hom-nay');
  const v = env.view();
  assert.ok(v.includes('Nhật ký canh tác số cho nhà vườn'));
  assert.ok(v.includes('thu hoạch') && v.includes('tiền bán') && v.includes('lời lỗ'), v.slice(0, 300));
});

test('vườn 1 lô: ca mới chọn sẵn lô đó; ca dùng quá kho thì hỏi trước khi lưu', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô đồi', crop: 'tieu', trees: 400 });
  await store.save('items', { id: 'th', name: 'Thuốc rệp', kind: 'thuoc', unit: 'chai', min: '' });
  await store.save('moves', { id: 'm0', itemId: 'th', date: addDays(t, -5), qty: 3, price: 300000, kind: 'open' });
  openShift(null, { type: 'phun' }); await tick();
  assert.equal($('#sheet [data-plot="p1"]').getAttribute('aria-pressed'), 'true', 'lô duy nhất được chọn sẵn');
  assert.equal($('#sheet [data-plot=""]').getAttribute('aria-pressed'), 'false', 'không còn mặc định Cả vườn');

  $('#sheet [data-add-m]').click(); await tick();
  set($('#sheet [data-m="itemId"]'), 'th'); await tick();
  set($('#sheet [data-m="qty"]'), '5'); await tick();
  $('#sheet [data-save]').click(); await tick(40);
  assert.ok($('#ask').open, 'hỏi trước khi lưu');
  assert.ok(askText().includes('Kho còn 3 chai Thuốc rệp, ca này dùng 5 chai'), askText());
  await answer(false);
  assert.equal(S.shifts.length, 0, 'bấm Thôi thì chưa lưu');
  assert.ok($('#sheet').open, 'biểu mẫu vẫn mở để sửa');
  set($('#sheet [data-m="qty"]'), '2'); await tick();
  $('#sheet [data-save]').click(); await tick(60);
  assert.ok(!$('#ask').open, 'đủ kho thì không hỏi');
  const sh = S.shifts[0];
  assert.deepEqual(sh.plotIds, ['p1'], 'chi phí tính vào lô');
  assert.equal(store.itemQty('th'), 1);

  // Sửa ca: dòng vật tư cho biết kho có bao nhiêu trước ca này, không phải số âm
  openShift(sh); await tick();
  assert.ok(sheetText().includes('kho còn 3 chai'), sheetText());
  set($('#sheet [data-m="qty"]'), '3'); await tick();
  $('#sheet [data-save]').click(); await tick(60);
  assert.ok(!$('#ask').open, 'dùng đúng bằng số có trong kho thì không hỏi');
  assert.equal(store.itemQty('th'), 0);
  openShift(S.shifts[0]); await tick();
  set($('#sheet [data-m="qty"]'), '4'); await tick();
  $('#sheet [data-save]').click(); await tick(40);
  assert.ok($('#ask').open && askText().includes('Kho còn 3 chai'), 'sửa ca vượt kho cũng hỏi');
  await answer(true);
  assert.equal(store.itemQty('th'), -1, 'bấm Vẫn lưu thì lưu');
  assert.ok(!$('#sheet').open);
});

test('giá vốn mỗi ký khô chỉ lấy chi phí lô đã phơi ra hàng khô', async () => {
  const sales = await import('../js/sales.js');
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 100) });
  await store.save('plots', { id: 'p2', name: 'Lô suối', crop: 'tieu', trees: 400 });
  const shift = (id, plotIds, other) => store.saveShift({ id, date: addDays(t, -60), type: 'khac', plotIds, weather: '', materials: [], labor: [], other, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await shift('a', ['p1'], 9000000); await shift('b', ['p2'], 40000000);
  // Lô đồi: hái và phơi xong. Lô suối: mới hái tươi, chưa phơi.
  await store.save('sales', { id: 'h1', kind: 'thu', date: addDays(t, -20), product: 'Tiêu tươi', qty: 900, plotIds: ['p1'], seasonId: 'v' });
  await store.save('sales', { id: 'd1', kind: 'phoi', date: addDays(t, -10), from: 'Tiêu tươi', fromQty: 900, product: 'Tiêu khô', qty: 300, plotIds: ['p1'], seasonId: 'v' });
  await store.save('sales', { id: 'h2', kind: 'thu', date: addDays(t, -2), product: 'Tiêu tươi', qty: 1200, plotIds: ['p2'], seasonId: 'v' });
  const r = sales.seasonReport(S.seasons.find(s => s.id === 'v'));
  const g = r.crops.find(x => x.crop === 'tieu');
  assert.equal(g.main.product, 'Tiêu khô');
  assert.deepEqual(g.partial, { done: 1, part: 0, of: 2, dry: true });
  // Lô đồi: 9 triệu + ca phun 3 chai (300.000 đ / 3 chai, lần sửa cuối dùng 4 chai = 400.000 đ)
  const loDoi = 9000000 + S.shifts.filter(s => s.plotIds.includes('p1') && s.id !== 'a').reduce((a, s) => a + store.shiftTotal(s), 0);
  assert.equal(Math.round(g.costPerKg), Math.round(loDoi / 300), 'không cộng 40 triệu của lô mới hái tươi');
  await go('#thu-hoach');
  assert.ok(env.view().includes('1/2 lô đã phơi'), 'nói rõ mới phơi xong mấy lô');
});

test('thẻ Trái đang nuôi chỉ hiện khi có đợt hoa hay vườn có sầu riêng; gợi ý lập kế hoạch theo mẫu', async () => {
  for (const s of [...S.sales]) await store.remove('sales', s.id);
  await go('#hom-nay');
  let v = env.view();
  assert.ok(!v.includes('Trái đang nuôi'), 'vườn tiêu chưa ghi đợt hoa thì không hiện thẻ sầu riêng');
  assert.ok(v.includes('Chưa có kế hoạch năm') || v.includes('Lập kế hoạch năm theo mẫu'), 'chưa có kế hoạch thì gợi ý (dòng riêng, hay một bước trong thẻ Vườn mới)');
  $('#view [data-plantpl]').click(); await tick();
  assert.ok(sheetText().includes('Lập kế hoạch cả năm theo mẫu'));
  if (t.slice(5) >= '10-01') assert.equal($('#sheet [data-year][aria-pressed="true"]').dataset.year, String(+t.slice(0, 4) + 1), 'cuối năm thì gợi ý năm sau');
  assert.ok(!$('#sheet [data-apply]').disabled, 'có việc để thêm');
  $('#sheet [data-apply]').click(); await tick(80);
  assert.ok(S.plans.length > 0);
  await go('#hom-nay');
  assert.ok(!env.view().includes('Chưa có kế hoạch năm'), 'có kế hoạch rồi thì thôi gợi ý');

  await store.save('plots', { id: 'sr', name: 'Lô sầu riêng', crop: 'sau_rieng', trees: 50 });
  await go('#hom-nay');
  v = env.view();
  assert.ok(v.includes('Trái đang nuôi') && v.includes('Chưa ghi đợt hoa nào'), 'vườn có sầu riêng vẫn nhắc ghi đợt hoa');
  await store.remove('plots', 'sr');
});

test('vụ mới gợi ý theo cây chính', async () => {
  const { seasonGuess } = await import('../js/views/settings.js');
  for (const s of [...S.seasons]) await store.remove('seasons', s.id);
  assert.deepEqual(seasonGuess('tieu', '2026-12-15'), { name: 'Vụ tiêu 2026–2027', from: '2026-05-01', to: '2027-04-30' });
  assert.deepEqual(seasonGuess('tieu', '2027-02-10'), { name: 'Vụ tiêu 2026–2027', from: '2026-05-01', to: '2027-04-30' }, 'đang hái đầu năm vẫn là vụ năm trước');
  assert.deepEqual(seasonGuess('ca_phe', '2026-12-15'), { name: 'Vụ cà phê 2026–2027', from: '2026-10-01', to: '2027-09-30' }, 'niên vụ cà phê 1/10 tới 30/9');
  assert.deepEqual(seasonGuess('ca_phe', '2027-01-08'), { name: 'Vụ cà phê 2026–2027', from: '2026-10-01', to: '2027-09-30' }, 'hái tháng 1 vẫn là vụ năm trước');
  assert.deepEqual(seasonGuess('khac', '2026-12-15'), { name: 'Vụ 2026–2027', from: '2026-12-01', to: '2027-11-30' });
  await store.save('seasons', { id: 's1', name: 'Vụ tiêu 2026–2027', from: '2026-05-01', to: '2027-04-30' });
  assert.equal(seasonGuess('tieu', '2026-12-15').from, '2027-05-01', 'đã có vụ này thì gợi ý vụ kế');
  // Biểu mẫu vụ mới dùng cây chính của vườn (vườn đang toàn tiêu)
  await go('#cai-dat');
  $('#view [data-newseason]').click(); await tick();
  assert.ok($('#v-name').value.startsWith('Vụ tiêu '), $('#v-name').value);
  assert.equal($('#v-from').value.slice(5), '05-01');
  $('#sheet').close();
});

test('mặt hàng: đổi loại thì đổi đơn vị thường dùng, đơn vị tự gõ thì giữ', async () => {
  const { openItem } = await import('../js/views/stock.js');
  openItem(); await tick();
  assert.equal($('#i-unit').value, 'kg');
  set($('#i-kind'), 'thuoc', 'change');
  assert.equal($('#i-unit').value, 'chai');
  set($('#i-kind'), 'vattu', 'change');
  assert.equal($('#i-unit').value, 'cái');
  set($('#i-unit'), 'cuộn');
  set($('#i-kind'), 'phan', 'change');
  assert.equal($('#i-unit').value, 'cuộn', 'đơn vị người dùng gõ thì không đổi');
  $('#sheet').close();
});

test('ô tiền thêm dấu chấm hàng nghìn khi đang gõ', async () => {
  assert.deepEqual(groupMoney('3000', 4), { value: '3.000', caret: 5 });
  assert.deepEqual(groupMoney('3.0000', 6), { value: '30.000', caret: 6 });
  assert.deepEqual(groupMoney('300000', 2), { value: '300.000', caret: 2 }, 'con trỏ giữa số vẫn đúng chỗ');
  assert.equal(groupMoney('50tr', 4), null, 'có chữ thì để nguyên');
  assert.equal(groupMoney('1,5', 3), null);
  assert.equal(groupMoney('300.000', 7), null, 'đã đúng thì thôi');
  const { moneyTyping } = await import('../js/ui.js');
  w.document.addEventListener('input', moneyTyping, true);
  openShift(null, { type: 'khac' }); await tick();
  const other = $('#sheet [data-k="other"]');
  assert.ok(other.hasAttribute('data-money'));
  set(other, '1500000'); await tick();
  assert.equal(other.value, '1.500.000');
  const n = $$('#sheet input[data-money]').length;
  assert.ok(n >= 1);
  $('#sheet').close();
  w.document.removeEventListener('input', moneyTyping, true);
});

test('bản mới tới lúc vừa mở app thì tự tải lại, đang dùng thì báo', async () => {
  const { watchUpdates } = await import('../js/update.js');
  const fake = () => { const x = new w.EventTarget(); x.controller = {}; x.register = () => Promise.resolve({}); return x; };
  let clock = 1000, shown = 0, reloaded = 0;
  const a = fake();
  watchUpdates(a, () => shown++, () => reloaded++, () => clock);
  clock += 3000;
  a.dispatchEvent(new w.Event('controllerchange')); await tick(5);
  assert.deepEqual([reloaded, shown], [1, 0], 'vừa mở: tải lại luôn');
  const b = fake();
  watchUpdates(b, () => shown++, () => reloaded++, () => clock);
  clock += 60000;
  b.dispatchEvent(new w.Event('controllerchange')); await tick(5);
  assert.deepEqual([reloaded, shown], [1, 1], 'đang dùng: hiện thanh Tải lại');
  const c = fake();
  watchUpdates(c, () => shown++, () => reloaded++, () => clock);
  openShift(null, { type: 'khac' }); await tick();
  c.dispatchEvent(new w.Event('controllerchange')); await tick(5);
  assert.deepEqual([reloaded, shown], [1, 2], 'đang mở biểu mẫu thì không tự tải lại');
  $('#sheet').close();
});

test('thời tiết: chưa có bản lưu thì không nói "dùng bản đã lưu"', async () => {
  globalThis.fetch = async () => { throw new Error('offline'); };
  await store.setSettings({ lat: 12.67, lon: 108.04, place: 'Buôn Ma Thuột', weather: null });
  await go('#thoi-tiet');
  $('#view [data-refresh]').click(); await tick(80);
  const v = env.view();
  assert.ok(v.includes('Chưa tải được thời tiết'), v.slice(0, 400));
  assert.ok(!v.includes('vẫn dùng bản đã lưu'));
});

test('nhập Excel: ghép tên lô trong file vào lô đang có', async () => {
  const imp = await import('../js/importer.js');
  const { plotMapHtml } = await import('../js/importExtra.js');
  const rows = [['Ngày', 'Lô', 'Nội dung', 'Số tiền'], ['01/12/2026', 'Lô 1', 'Xăng máy bơm', '150000'], ['02/12/2026', 'Lô 3', 'Thuê máy cắt cỏ', '400000']];
  const map = imp.guessMap(rows[0], 'other');
  let pv = imp.preview(rows, 0, 'other', map, {});
  assert.deepEqual([...pv.newPlots.values()], ['Lô 1', 'Lô 3']);
  const html = plotMapHtml(pv, {});
  assert.ok(html.includes('Lô &quot;Lô 1&quot; trong file') || html.includes('Lô "Lô 1" trong file'));
  assert.ok(html.includes('Ghép vào Lô đồi'));
  const key = [...pv.filePlots].find(([, nm]) => nm === 'Lô 1')[0];
  assert.ok(html.includes(`data-plotmap="${key}"`));
  pv = imp.preview(rows, 0, 'other', map, { plotMap: { [key]: 'p1' } });
  assert.deepEqual([...pv.newPlots.values()], ['Lô 3'], 'Lô 1 ghép vào Lô đồi, chỉ còn Lô 3 tạo mới');
  const before = S.plots.length;
  await imp.commit(pv, 'so.xlsx');
  assert.equal(S.plots.length, before + 1);
  const xang = S.shifts.find(s => s.other === 150000);
  assert.deepEqual(xang.plotIds, ['p1'], 'chi phí vào Lô đồi');
  // Màn hình nhập có ô chọn ghép lô
  assert.ok(plotMapHtml(imp.preview(rows, 0, 'other', map, {}), {}).includes('data-plotmap'));
});

test('Xoá toàn bộ dữ liệu xoá cả tên vườn, vị trí, đồng bộ, nhóm, cách ghép cột', async () => {
  const { logError, list } = await import('../js/errlog.js');
  await store.setSettings({ gardenName: 'Vườn tiêu nhà chị Ba', lat: 12.67, lon: 108.04, place: 'Buôn Ma Thuột', sheetUrl: 'https://script.google.com/macros/s/x/exec', sheetKey: 'k',
    team: { name: 'Nhóm tiêu', url: 'https://script.google.com/macros/s/y/exec' }, importMaps: [{ id: 'm', name: 'Sổ cũ' }], lastDealer: 'd', harvestPayBy: 'kg' });
  store.markChanged(123);
  logError(new Error('thử'));
  assert.ok(list().length > 0);
  await go('#cai-dat');
  $('#view [data-wipe]').click(); await tick();
  set($('#ask-word'), 'XOA'); // xoá sổ thật phải gõ XOA
  await answer(true); await tick(80);
  for (const k of ['place', 'sheetUrl', 'sheetKey', 'lastDealer']) assert.ok(!S.settings[k], `${k} đã xoá`);
  assert.equal(S.settings.gardenName, 'Vườn nhà mình');
  assert.equal(S.settings.lat, null);
  assert.equal(S.settings.team, null);
  assert.equal(S.settings.importMaps, undefined);
  assert.equal(S.settings.harvestPayBy, undefined);
  assert.ok(S.settings.schema, 'giữ số bản dữ liệu');
  assert.equal(store.lastChange(), 0, 'không còn báo "chưa đồng bộ"');
  assert.equal(list().length, 0, 'nhật ký lỗi đã xoá');
  assert.equal(S.plots.length + S.shifts.length + S.items.length + S.plans.length, 0);
  await go('#du-lieu');
  assert.ok(env.view().includes('Bảng tính trên Google vẫn còn'));
});
