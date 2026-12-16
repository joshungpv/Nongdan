// Dùng thử 15/12/2026, vai anh Tư: nhập sổ tiêu 4 trang từ Excel, rồi xuất ra Excel và nhập lại vào vườn trống.
// Đoán đúng sổ ca làm, đọc "Đã trả" theo từng dòng, báo trước kho âm, nhập xong một trang thì mở trang kế.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, fixture, errors } = env;
after(() => env.close());
const view = env.view;
const imp = await import('../js/importer.js');
const { exportSheets } = await import('../js/exporter.js');
const { writeXlsx, readXlsx } = await import('../js/xlsx.js');

async function pickBuf(name, buf) {
  if ($('[data-cancel]')) { $('[data-cancel]').click(); await tick(); }
  const input = $('#i-file');
  Object.defineProperty(input, 'files', { value: [{ name, arrayBuffer: async () => buf }], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && !$('#i-sheet'); i++) await tick(50);
  assert.ok($('#i-sheet'), 'đọc được file');
}
const bufOf = name => { const b = fixture(name); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const kindNow = () => $('[data-kind][aria-pressed="true"]')?.dataset.kind;
const sheetNow = () => $('#i-sheet')?.selectedOptions[0].textContent;
const sheetTo = async name => {
  const sel = $('#i-sheet');
  sel.value = String([...sel.options].find(o => o.textContent === name).value);
  sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  await tick();
};
const importNow = async () => {
  $('[data-go]').click(); await tick(80);
  if ($('#ask').open) { $('#ask [data-a="1"]').click(); }
  await tick(200);
};
const byName = (s, n) => S[s].find(x => x.name === n);
// Số liệu để so trước và sau khi xuất rồi nhập lại
const facts = () => ({
  shifts: S.shifts.length,
  shiftCost: S.shifts.reduce((a, s) => a + store.shiftTotal(s), 0),
  bought: S.purchases.reduce((a, p) => a + store.purchaseTotal(p), 0),
  dealerOwed: Object.fromEntries(S.dealers.map(d => [d.name, store.dealerOwed(d.id)])),
  stock: Object.fromEntries(S.items.map(i => [i.name, store.itemQty(i.id)])),
  workerOwed: Object.fromEntries(S.workers.map(x => [x.name, store.owed(x.id)]))
});

test('đoán đúng sổ ca làm có cột "Đơn giá công", trang Thu hoạch không giống sổ nào', () => {
  const ca = ['Ngày', 'Công việc', 'Lô', 'Phân thuốc', 'SL', 'ĐVT', 'Thành tiền', 'Người làm', 'Số công', 'Đơn giá công', 'Chi khác', 'Ghi chú'];
  assert.equal(imp.guessKind(ca), 'shift');
  assert.equal(imp.guessKind(['Ngày mua', 'Tên hàng', 'Loại', 'Số lượng', 'ĐVT', 'Đơn giá', 'Thành tiền', 'Đại lý', 'Đã trả']), 'buy');
  assert.equal(imp.guessKind(['Ngày', 'Khoản chi', 'Số tiền', 'Lô']), 'other');
  assert.equal(imp.kindScore(['Ngày', 'Lô', 'Tiêu tươi (kg)', 'Tiêu khô (kg)', 'Giá bán', 'Người mua']).score, 0);
});

test('nhập sổ tiêu 4 trang: mỗi trang tự mở tiếp, Đã trả đọc từng dòng, báo kho âm', async () => {
  for (const [id, name] of [['l1', 'Lô 1'], ['l2', 'Lô 2'], ['l3', 'Lô 3']]) await store.save('plots', { id, name, crop: 'tieu', trees: 500 });
  await go('#nhap-file');
  await pickBuf('so-vuon-tieu-anh-tu.xlsx', bufOf('so-vuon-tieu-anh-tu.xlsx'));
  assert.equal(sheetNow(), 'Sổ ca làm');
  assert.equal(kindNow(), 'shift', 'sổ ca làm không bị đoán thành nhập hàng');
  let v = view();
  assert.ok(v.includes('Kho sẽ bị âm') && v.includes('NPK 16-16-8 chưa có trong kho') && v.includes('Nên nhập trang mua hàng trong file này trước'));

  await sheetTo('Mua phân thuốc');
  assert.equal(kindNow(), 'buy');
  v = view();
  assert.ok(v.includes('trả 3.200.000 đ, còn nợ 1.600.000 đ'), 'xem trước ghi rõ trả bao nhiêu, còn nợ bao nhiêu: ' + v.slice(v.indexOf('Xem trước'), v.indexOf('Xem trước') + 400));
  await importNow();
  assert.equal(store.dealerOwed(byName('dealers', 'Đại lý Ba Tâm').id), 1600000, 'món để trống Đã trả tính là trả đủ món đó');
  assert.equal(sheetNow(), 'Chi phí khác', 'nhập xong mở luôn trang kế, không phải chọn lại file');
  assert.equal(kindNow(), 'other');

  await importNow();
  assert.equal(sheetNow(), 'Sổ ca làm', 'bỏ qua trang Thu hoạch, quay về trang ca làm chưa nhập');
  v = view();
  assert.ok(v.includes('Kali clorua (KCl) chưa có trong kho') && !v.includes('NPK 16-16-8 chưa có'), 'giờ chỉ còn Kali chưa có');
  await importNow();
  assert.ok(!$('#i-sheet'), 'nhập hết các trang thì đóng');
  assert.equal(S.imports.length, 3);

  assert.equal(store.itemQty(byName('items', 'NPK 16-16-8').id), 50);
  assert.equal(store.itemQty(byName('items', 'Thuốc trừ nấm Metalaxyl').id), 6);
  const ca = S.shifts.filter(s => S.imports.find(i => i.kind === 'shift')?.id === s.importId);
  assert.equal(ca.reduce((a, s) => a + store.shiftTotal(s), 0), 5380000, 'ca làm khớp tính tay');
  const khac = S.shifts.filter(s => S.imports.find(i => i.kind === 'other')?.id === s.importId);
  assert.equal(khac.reduce((a, s) => a + store.shiftTotal(s), 0), 1920000);
});

test('xuất ra Excel rồi nhập lại vào vườn trống: số liệu khớp', async () => {
  await store.save('sales', { id: 'b1', kind: 'ban', date: '2026-12-01', product: 'Tiêu khô', qty: 290, price: 145000, buyer: 'Cô Hai', received: 40000000 });
  const before = facts();
  const sheets = exportSheets();
  assert.deepEqual(sheets.map(s => s.name), ['Ca làm', 'Nhập hàng', 'Chi phí khác', 'Thu hoạch và bán', 'Trả tiền', 'Sơ đồ trụ', 'Đọc trước']);
  assert.equal(sheets[1].rows.length, 3, 'mỗi món một dòng');
  assert.deepEqual(sheets[1].rows.slice(1).map(r => r[8]), [3200000, 0], 'Đã trả ghi số ở mọi dòng, cộng lại đúng số đã trả');
  assert.equal(sheets[2].rows.length, 3, 'hai khoản chi phí khác');
  assert.ok(sheets[3].rows.some(r => r[1] === 'Bán' && r[8] === 'Cô Hai' && r[7] === 42050000));
  const back = await readXlsx(await writeXlsx(sheets).arrayBuffer());
  assert.deepEqual(back[0].rows[0], sheets[0].rows[0], 'đọc lại được file vừa xuất');

  // Xoá cả ba lần nhập để vườn trống, rồi nhập lại file vừa xuất
  for (const i of [...S.imports]) await imp.undoImport(i);
  await tick();
  assert.equal(S.shifts.length + S.purchases.length + S.dealers.length, 0, 'vườn trống');
  await pickBuf('nongdan-so-vuon.xlsx', await writeXlsx(sheets).arrayBuffer());
  assert.equal(kindNow(), 'shift');
  await sheetTo('Nhập hàng');
  assert.equal(kindNow(), 'buy');
  await importNow();
  assert.equal(sheetNow(), 'Chi phí khác');
  await importNow();
  assert.equal(sheetNow(), 'Ca làm', 'không mở các trang chỉ để xem');
  assert.ok(!view().includes('Kho sẽ bị âm: NPK'), 'đã có hàng mua thì NPK không âm');
  await importNow();
  assert.ok(!$('#i-sheet'));
  assert.deepEqual(facts(), before, 'ca làm, nhập hàng, nợ đại lý, kho và tiền công đều khớp');
});

test('nút Xuất ra Excel ở màn Nhập từ Excel và Cài đặt', async () => {
  await go('#nhap-file');
  assert.ok($('#view [data-export-x]'));
  $('#view [data-export-x]').click(); await tick();
  assert.ok($('#toast').textContent.includes('Đang tải file Excel'));
  await go('#cai-dat');
  assert.ok($('#view [data-xlsx]'));
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
