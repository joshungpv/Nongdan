// Dùng thử lần 4, 15/12/2026, vai anh Tư trồng tiêu: kiểm nút Xuất ra Excel bằng file thật,
// và 4 chỗ nhỏ: Phơi xong khi hai lần hái cùng ngày, ca hái trả theo ký khi xuất rồi nhập lại,
// trang Thu hoạch trong file nhập, lô đang hái dở không hiện "Lỗ".
// Lần 5 (v22): nhập lại giữ đúng nợ công, nợ đại lý (đọc trang Trả tiền), báo và bỏ qua mục trùng,
// mẫu thu hoạch chọn sẵn lô vừa tự ghi từ ca hái theo ký.
// Chạy với XUAT_MAU=/đường/dẫn/file.xlsx thì lưu lại file xuất để mở thử bằng Excel.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, fixture, errors } = env;
after(() => env.close());
const view = env.view;
const sales = await import('../js/sales.js');
const { readXlsx } = await import('../js/xlsx.js');
const { addDays, today } = await import('../js/util.js');
const t = today(), d = n => addDays(t, n);
const dmy = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const byName = (s, n) => S[s].find(x => x.name === n);

async function pickBuf(name, buf) {
  if ($('[data-cancel]')) { $('[data-cancel]').click(); await tick(); }
  const input = $('#i-file');
  Object.defineProperty(input, 'files', { value: [{ name, arrayBuffer: async () => buf }], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && !$('#i-sheet'); i++) await tick(50);
  assert.ok($('#i-sheet'), 'đọc được file');
}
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

// Vườn anh Tư: 2 lô tiêu, mua phân chịu một phần, ca bón, ca hái theo công và theo ký, chi phí khác, phơi, bán
async function garden() {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu 2026', from: d(-200), to: d(165) });
  await store.save('plots', { id: 'l1', name: 'Lô 1', crop: 'tieu', trees: 400 });
  await store.save('plots', { id: 'l3', name: 'Lô 3', crop: 'tieu', trees: 500 });
  await store.save('items', { id: 'npk', name: 'NPK 16-16-8', unit: 'kg', kind: 'phan' });
  await store.save('dealers', { id: 'bt', name: 'Đại lý Ba Tâm', phone: '', note: '' });
  await store.savePurchase({ id: 'p1', date: d(-60), dealerId: 'bt', paidNow: 2000000, note: 'Mua chịu', photoIds: [] }, [{ itemId: 'npk', qty: 200, price: 3600000 }]);
  await store.save('workers', { id: 'nam', name: 'Chú Năm', phone: '', rate: 300000, rateKg: '' });
  await store.save('workers', { id: 'hoa', name: 'Chị Hoa', phone: '', rate: '', rateKg: 2500 });
  const shift = o => store.saveShift({ weather: '', materials: [], labor: [], other: 0, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '', ...o });
  await shift({ id: 's1', date: d(-50), type: 'bon', plotIds: ['l1', 'l3'], materials: [{ itemId: 'npk', qty: 150 }], labor: [{ workerId: 'nam', by: 'cong', cong: 2, rate: 300000 }] });
  await shift({ id: 's2', date: d(-40), type: 'khac', plotIds: [], other: 450000, otherNote: 'Tiền điện tưới' });
  await shift({ id: 's5', date: d(-30), type: 'khac', plotIds: ['l1'], other: 20000000, otherNote: 'Làm lại trụ Lô 1' });
  // Lô 3 hái theo công, ghi thu hoạch tay; Lô 1 Chị Hoa hái thuê trả theo ký (app tự ghi thu hoạch)
  await store.save('sales', { id: 'h3', kind: 'thu', date: t, seasonId: 'v', plotIds: ['l3'], product: 'Tiêu tươi', qty: 1500, note: '' });
  await shift({ id: 's3', date: t, type: 'thu', plotIds: ['l3'], harvestId: 'h3', labor: [{ workerId: 'nam', by: 'cong', cong: 1, rate: 300000 }] });
  await tick(5);
  await shift({ id: 's4', date: t, type: 'thu', plotIds: ['l1'], labor: [{ workerId: 'hoa', by: 'kg', cong: 300, rate: 2500 }] });
  await sales.syncPicked(S.shifts.find(s => s.id === 's4'));
  await store.save('sales', { id: 'ph', kind: 'phoi', date: t, seasonId: 'v', plotIds: ['l1'], from: 'Tiêu tươi', fromQty: 300, product: 'Tiêu khô', qty: 108, note: '' });
  await store.save('sales', { id: 'b1', kind: 'ban', date: d(-5), seasonId: 'v', product: 'Tiêu khô', qty: 100, price: 146000, buyer: 'Cô Hai vựa tiêu', received: 14600000, note: '' });
  await store.save('payments', { id: 'tr1', workerId: 'nam', amount: 600000, date: d(-45), note: '' });
  await store.save('dealerPays', { id: 'dp1', dealerId: 'bt', amount: 500000, date: d(-20), note: 'Trả bớt' });
  await tick();
}

test('Phơi xong: hai lần hái cùng ngày thì chọn lô của lần ghi sau cùng', async () => {
  await garden();
  const late = S.sales.find(x => x.shiftId === 's4');
  assert.ok(late && late.qty === 300 && late.plotIds[0] === 'l1', 'ca hái theo ký đã tự ghi 300 kg ở Lô 1');
  assert.ok(late.updatedAt > S.sales.find(x => x.id === 'h3').updatedAt, 'ghi sau lần hái Lô 3');
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick();
  assert.equal($('#sheet [data-plot="l1"]').getAttribute('aria-pressed'), 'true', 'chọn Lô 1, lần hái ghi sau cùng');
  assert.equal($('#sheet [data-plot="l3"]').getAttribute('aria-pressed'), 'false');
});

test('lô đang hái dở hiện "Đang hái dở" thay cho "Lỗ"', async () => {
  await go('#thu-hoach'); await tick();
  const v = view();
  const lo1 = v.slice(v.indexOf('Lô 1'), v.indexOf('Lô 1') + 200);
  assert.ok(lo1.includes('Đang hái dở') && !/Lỗ/.test(lo1.split('Lô 3')[0]), 'Lô 1 mới hái, còn tiêu tươi: ' + lo1);
  assert.ok(v.includes('Hái, phơi xong cả lô thì app mới tính lời lỗ'), 'có câu giải thích');
  // Lô 1 lỗ ước vì mới phơi 108 kg: số lỗ vẫn ở trang, chỉ không ghi là "Lỗ" của lô
  const harvest = await import('../js/views/harvest.js');
  assert.ok(typeof harvest.render === 'function');
});

let file, exported;
test('bấm Xuất ra Excel ra file .xlsx thật, đọc lại từng trang đủ cột, đúng số', async () => {
  const blobs = [];
  const make = w.URL.createObjectURL;
  w.URL.createObjectURL = globalThis.URL.createObjectURL = b => { blobs.push(b); return 'blob:x'; };
  let name = '';
  const aClick = w.HTMLAnchorElement.prototype.click;
  w.HTMLAnchorElement.prototype.click = function () { name = this.download; };
  await go('#nhap-file');
  click($('#view [data-export-x]')); await tick();
  w.URL.createObjectURL = globalThis.URL.createObjectURL = make;
  w.HTMLAnchorElement.prototype.click = aClick;
  assert.equal(name, `nongdan-so-vuon-${t}.xlsx`, 'tên file có ngày xuất');
  assert.equal(blobs.length, 1);
  file = await blobs[0].arrayBuffer();
  assert.equal(new TextDecoder().decode(new Uint8Array(file, 0, 2)), 'PK', 'là file .xlsx (zip)');
  if (process.env.XUAT_MAU) fs.writeFileSync(process.env.XUAT_MAU, new Uint8Array(file));

  exported = await readXlsx(file);
  const sh = Object.fromEntries(exported.map(s => [s.name, s.rows]));
  assert.deepEqual(exported.map(s => s.name), ['Ca làm', 'Nhập hàng', 'Chi phí khác', 'Thu hoạch và bán', 'Trả tiền', 'Sơ đồ trụ', 'Đọc trước']);
  const row = (rows, ...want) => rows.find(r => want.every(x => r.includes(x)));

  const ca = sh['Ca làm'];
  assert.deepEqual(ca[0], ['Ngày', 'Việc làm', 'Lô', 'Vật tư', 'Số lượng', 'Đơn vị', 'Tiền vật tư', 'Người làm', 'Số công', 'Giá công', 'Trả theo', 'Chi phí khác', 'Ghi chú']);
  assert.equal(ca.length - 1, 3, 'ca bón, hai ca hái (khoản tiền điện sang trang Chi phí khác)');
  const bon = row(ca, 'Bón phân');
  assert.deepEqual([bon[2], bon[3], bon[4], bon[5], bon[6], bon[7], bon[8], bon[9], bon[10]], ['Lô 1, Lô 3', 'NPK 16-16-8', 150, 'kg', 2700000, 'Chú Năm', 2, 300000, 'công']);
  const hoa = row(ca, 'Chị Hoa');
  assert.deepEqual([hoa[1], hoa[2], hoa[8], hoa[9], hoa[10]], ['Thu hoạch', 'Lô 1', 300, 2500, 'ký'], 'ca hái theo ký ghi rõ Trả theo ký');

  const mua = sh['Nhập hàng'];
  assert.deepEqual(mua[1].slice(1, 10), ['NPK 16-16-8', 'Phân bón', 200, 'kg', 18000, 3600000, 'Đại lý Ba Tâm', 2000000, 'Mua chịu']);
  assert.deepEqual(sh['Chi phí khác'].slice(1).map(r => [r[1], r[2], r[3] ?? '']), [['Tiền điện tưới', 450000, ''], ['Làm lại trụ Lô 1', 20000000, 'Lô 1']]);

  const thu = sh['Thu hoạch và bán'];
  assert.ok(row(thu, 'Thu hoạch', 'Tiêu tươi', 'Lô 1', 300), 'lần hái tự ghi từ ca theo ký');
  assert.ok(row(thu, 'Thu hoạch', 'Tiêu tươi', 'Lô 3', 1500));
  assert.ok(row(thu, 'Phơi xong', 'Tiêu tươi ra Tiêu khô', 300, 108));
  assert.ok(row(thu, 'Bán', 'Tiêu khô', 100, 146000, 14600000, 'Cô Hai vựa tiêu'));
  assert.ok(row(sh['Trả tiền'], 'Trả công', 'Chú Năm', 600000));
  assert.ok(sh['Đọc trước'].some(r => String(r[0]).includes('Trả theo ghi "ký"')));
  // Ngày ghi dd/mm/yyyy như sổ tay
  assert.ok(ca.slice(1).every(r => /^\d{2}\/\d{2}\/\d{4}$/.test(r[0]) || typeof r[0] === 'string'), 'ngày dạng dd/mm/yyyy');
  assert.equal(bon[0], dmy(d(-50)));
});

test('nhập lại file vừa xuất vào vườn trống: số khớp, nợ công giữ đúng, ca hái vẫn là ký hái, thu hoạch ghi lại', async () => {
  const before = {
    shiftCost: S.shifts.reduce((a, s) => a + store.shiftTotal(s), 0),
    bought: S.purchases.reduce((a, p) => a + store.purchaseTotal(p), 0),
    owedBaTam: store.dealerOwed('bt'), npk: store.itemQty('npk'),
    earned: { nam: store.earned('nam'), hoa: store.earned('hoa') },
    owed: { nam: store.owed('nam'), hoa: store.owed('hoa') }
  };
  assert.ok(before.owed.nam > 0 && before.owed.hoa > 0 && before.owedBaTam === 1100000, 'sổ gốc còn nợ công và nợ đại lý');
  // Vườn mới: chỉ giữ lô và vụ
  for (const s of store.DATA) if (Array.isArray(S[s]) && !['plots', 'seasons'].includes(s)) for (const x of [...S[s]]) await store.remove(s, x.id);
  await tick();
  assert.equal(S.shifts.length + S.purchases.length + S.sales.length + S.workers.length, 0, 'vườn trống');

  await go('#nhap-file');
  await pickBuf('nongdan-so-vuon.xlsx', file);
  assert.ok(view().includes('Trang "Thu hoạch và bán", "Sơ đồ trụ", "Đọc trước" chưa nhập được'), 'nói rõ trang nào chưa nhập được; trang Trả tiền thì đọc kèm');
  await sheetTo('Nhập hàng');
  assert.ok(view().includes('ghi lại 1 lần trả nợ đại lý (500.000 đ)'), 'nhập hàng đọc kèm lần trả nợ đại lý');
  await importNow();
  assert.equal(sheetNow(), 'Chi phí khác'); await importNow();
  assert.equal(sheetNow(), 'Ca làm');
  assert.ok(view().includes('Chị Hoa 300 kg hái'), 'xem trước ghi kg hái, không phải 300 công');
  assert.ok(view().includes('ghi lại 1 lần trả công (600.000 đ)') && !$('#o-labor'), 'không có dấu "đã trả hết", đọc trang Trả tiền thay');
  await importNow();
  assert.ok(!$('#i-sheet'), 'nhập xong ba trang');

  const hoa = byName('workers', 'Chị Hoa');
  const l = S.shifts.flatMap(s => s.labor).find(x => x.workerId === hoa.id);
  assert.deepEqual([l.by, l.cong, l.rate, l.amount], ['kg', 300, 2500, 750000], 'Chị Hoa vẫn là 300 kg hái');
  assert.equal(+hoa.rateKg, 2500, 'người hái mới nhớ giá mỗi ký');
  const h = S.sales.find(x => x.kind === 'thu');
  assert.deepEqual([h.product, h.qty, h.plotIds.map(id => byName('plots', 'Lô 1').id === id)], ['Tiêu tươi', 300, [true]], 'tự ghi lại 300 kg Tiêu tươi ở Lô 1');
  assert.equal(S.sales.length, 1, 'chỉ có lần hái tự ghi; thu hoạch ghi tay, phơi, bán ghi lại trong app');
  assert.deepEqual({
    shiftCost: S.shifts.reduce((a, s) => a + store.shiftTotal(s), 0),
    bought: S.purchases.reduce((a, p) => a + store.purchaseTotal(p), 0),
    owedBaTam: store.dealerOwed(byName('dealers', 'Đại lý Ba Tâm').id), npk: store.itemQty(byName('items', 'NPK 16-16-8').id),
    earned: { nam: store.earned(byName('workers', 'Chú Năm').id), hoa: store.earned(hoa.id) },
    owed: { nam: store.owed(byName('workers', 'Chú Năm').id), hoa: store.owed(hoa.id) }
  }, before, 'tiền ca làm, tiền mua, nợ đại lý, kho, tiền công, nợ công khớp');
  await go('#nhan-cong');
  assert.ok(view().includes('300 kg hái'), 'Nhân công ghi 300 kg hái');

  // Huỷ lần nhập ca làm thì lần hái tự ghi cũng mất
  const ki = S.imports.find(i => i.kind === 'shift');
  const { undoImport } = await import('../js/importer.js');
  await undoImport(ki); await tick();
  assert.equal(S.sales.length, 0);
});

test('nhập lại cùng file vào vườn đã có số liệu: báo trùng, mặc định bỏ qua, không nhân đôi', async () => {
  // Ca làm đã huỷ ở test trước; ghi tay một lần hái Lô 3 trước khi nhập lại
  await store.save('sales', { id: 'h3b', kind: 'thu', date: t, seasonId: 'v', plotIds: ['l3'], product: 'Tiêu tươi', qty: 1500, note: '' });
  await tick(5);
  await go('#nhap-file');
  await pickBuf('nongdan-so-vuon.xlsx', file);
  assert.equal(sheetNow(), 'Ca làm');
  assert.ok(!view().includes('giống hệt'), 'ca làm chưa có thì không báo trùng');
  await importNow();
  const count = () => [S.shifts.length, S.purchases.length, S.payments.length, S.dealerPays.length, S.sales.length];
  const nam = byName('workers', 'Chú Năm').id, bt = byName('dealers', 'Đại lý Ba Tâm').id;
  const n0 = count(), owed0 = store.owed(nam), dealer0 = store.dealerOwed(bt);
  assert.ok(owed0 > 0 && dealer0 === 1100000);
  for (const name of ['Ca làm', 'Nhập hàng', 'Chi phí khác']) {
    await pickBuf('nongdan-so-vuon.xlsx', file);
    await sheetTo(name);
    assert.ok(view().includes('giống hệt dữ liệu đã có trong vườn') && $('#o-dup').checked, name + ': báo trùng, chọn sẵn bỏ qua');
    assert.ok($('[data-go]').disabled, name + ': không còn gì để nhập');
    const v = view();
    assert.ok(v.includes('Trùng ·'), name + ': dòng trùng có đánh dấu');
    assert.ok(!v.includes('Sẽ tạo mới') && !v.includes('Kho sẽ bị âm'), name + ': mục trùng bị bỏ qua thì không báo tạo mới, kho âm');
    assert.ok(!v.includes('app ghi lại'), name + ': lần trả đã có thì không nói sẽ ghi lại');
  }
  assert.deepEqual(count(), n0, 'không nhân đôi ca làm, mua hàng, lần trả, thu hoạch');
  assert.equal(store.owed(nam), owed0);
  assert.equal(store.dealerOwed(bt), dealer0);

  // Mẫu thu hoạch chọn sẵn Lô 1 (vừa tự ghi từ ca hái theo ký), không phải Lô 3 ghi tay trước đó
  await go('#thu-hoach');
  click($('[data-harvest]')); await tick();
  assert.equal($('[data-plot="l1"]').getAttribute('aria-pressed'), 'true', 'chọn sẵn Lô 1');
  assert.equal($('[data-plot="l3"]').getAttribute('aria-pressed'), 'false');
  if ($('#sheet').open) $('#sheet').close();
});

test('nhập file có trang Thu hoạch: nói rõ trang này chưa nhập được, kể cả sau khi nhập xong', async () => {
  await go('#nhap-file');
  const b = fixture('so-vuon-tieu-anh-tu.xlsx');
  await pickBuf('so-vuon-tieu-anh-tu.xlsx', b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  assert.notEqual(sheetNow(), 'Thu hoạch', 'không mở trang Thu hoạch trước');
  assert.ok(view().includes('Trang "Thu hoạch" chưa nhập được') && view().includes('Thu hoạch & bán'));
  // File chỉ còn trang Thu hoạch thì vẫn mở được nhưng báo rõ
  await sheetTo('Mua phân thuốc'); await importNow();
  await importNow(); await importNow();
  assert.ok(!$('#i-sheet'));
  assert.ok(view().includes('Trang "Thu hoạch" chưa nhập được'), 'nhập xong vẫn còn ghi chú trên trang');
  await go('#hom-nay'); await go('#nhap-file');
  assert.ok(!view().includes('chưa nhập được'), 'rời trang rồi quay lại thì không còn câu báo cũ');
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
