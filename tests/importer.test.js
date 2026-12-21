// Chuyển từ bản thử tay lúc làm tính năng. Chạy: npm test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, fixture, errors } = env;
after(() => env.close());
const check = (c, m) => assert.ok(c, m);
const view = env.view;

test('nhập từ Excel, CSV và dán từ bảng tính', async () => {
  const imp = await import('../js/importer.js');
  const x = await import('../js/xlsx.js');

  // Đọc ngày, tiền, việc
  const Y = new Date().getFullYear();
  check(imp.parseDate('05/11/2026') === '2026-11-05' && imp.parseDate('5-11-26') === '2026-11-05' && imp.parseDate('2026-11-05') === '2026-11-05' && imp.parseDate(46331) === '2026-11-05', 'dates d/m/y, short year, iso, Excel serial');
  check(imp.parseDate('5/11') === `${Y}-11-05` && imp.parseDate('31/02/2026') === '' && imp.parseDate('abc') === '' && imp.parseDate('') === '', 'date without year uses this year; bad dates empty');
  const N = v => imp.parseNum(v);
  check(N('1.250.000') === 1250000 && N('1,250,000 đ') === 1250000 && N('450.000đ') === 450000 && N('300k') === 300000 && N('1,2tr') === 1200000 && N('1tr2') === 1200000 && N('2,5') === 2.5 && N('2.5') === 2.5 && N(18000) === 18000 && isNaN(N('abc')) && N('1.234,5') === 1234.5, 'money and numbers in Vietnamese formats');
  check(imp.parseTask('Bón phân') === 'bon' && imp.parseTask('tưới nước') === 'tuoi' && imp.parseTask('Xịt thuốc rệp') === 'phun' && imp.parseTask('Làm cỏ') === 'co' && imp.parseTask('Hái trái') === 'thu' && imp.parseTask('Sửa ống') === 'khac' && imp.parseTask('Thuê máy cày') === 'khac' && imp.parseTask('Tỉa bông') === 'cat' && imp.parseTask('Thu hoạch') === 'thu', 'task names guessed, whole words only');

  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  const qty = name => store.itemQty(S.items.find(i => i.name === name).id);
  const npk0 = qty('NPK 16-16-8'), rep0 = qty('Thuốc trừ rệp'), shifts0 = S.shifts.length, pays0 = S.payments.length, items0 = S.items.length, dealers0 = S.dealers.length;
  const owedTu0 = store.owed(S.workers.find(x => x.name === 'Anh Tư').id);

  // File Excel thật (làm bằng openpyxl): sổ ca làm có dòng tiêu đề ở dòng 3, dòng tổng, ô trống
  const buf = fixture('so-vuon.xlsx');
  const sheets = await x.readXlsx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const rows = sheets[0].rows;
  const hdr = imp.guessHeader(rows);
  check(hdr === 2, 'header row found at row 3');
  const hs = rows[hdr].map(String);
  check(imp.guessKind(hs) === 'shift', 'kind guessed: ca làm');
  const map = imp.guessMap(hs, 'shift');
  check(map.date === 0 && map.type === 1 && map.plots === 2 && map.item === 3 && map.qty === 4 && map.unit === 5 && map.money === 6 && map.worker === 7 && map.cong === 8 && map.rate === 9 && map.note === 10, 'columns mapped: ' + JSON.stringify(map));
  const pv = imp.preview(rows, hdr, 'shift', map, { useStock: true, laborPaid: true });
  check(pv.groups.length === 3 && pv.rows === 4, 'four rows make three shifts (same day, job, plot grouped)');
  check(pv.skipped.some(s => s.why === 'Dòng tổng cộng' && s.line === 9), 'total row skipped with reason');
  check(pv.total === 3600000 + 600000 + 600000 + 450000 + 300000, 'preview total ' + pv.total);
  check(pv.newItems.size === 0 && pv.newPlots.size === 0 && pv.newWorkers.size === 0, 'nothing new to create for sample garden');
  const r1 = await imp.commit(pv, 'so-vuon.xlsx'); await tick();
  check(S.shifts.length === shifts0 + 3 && S.imports.length === 1, 'three shifts saved and import recorded');
  const bon = S.shifts.find(s => s.importId === r1.id && s.type === 'bon');
  check(bon.materials.length === 2 && bon.materials[0].cost === 3600000 && bon.labor[0].amount === 600000 && bon.note === 'sau mưa', 'material cost from file, labor, note');
  const phun = S.shifts.find(s => s.importId === r1.id && s.type === 'phun');
  check(phun.materials[0].qty === 2.5 && phun.materials[0].cost === 450000 && phun.labor[0].rate === 300000, 'comma quantity, 450.000đ and 300k read');
  const tuoi = S.shifts.find(s => s.importId === r1.id && s.type === 'tuoi');
  check(tuoi.plotIds.length === 2, 'two plots split by comma');
  check(qty('NPK 16-16-8') === npk0 - 200 && qty('Thuốc trừ rệp') === rep0 - 2.5, 'stock reduced');
  check(S.payments.length === pays0 + 2 && store.owed(S.workers.find(x => x.name === 'Anh Tư').id) === owedTu0, 'labor marked paid');

  // Nhập hàng: trang thứ hai, đại lý mới, món mới, mua chịu một phần
  const rows2 = sheets[1].rows, hs2 = rows2[0].map(String);
  check(imp.guessKind(hs2) === 'buy', 'kind guessed: nhập hàng');
  const map2 = imp.guessMap(hs2, 'buy');
  const pv2 = imp.preview(rows2, 0, 'buy', map2, {});
  check(pv2.groups.length === 2 && pv2.newDealers.size === 1 && pv2.newItems.size === 1 && [...pv2.newItems.values()][0].kind === 'vattu', 'two purchases, one new dealer, one new item (vật tư)');
  const r2 = await imp.commit(pv2, 'Mua hàng'); await tick();
  const hl = S.dealers.find(d => d.name === 'Đại lý Hai Lúa');
  check(hl && store.dealerBought(hl.id) === 9000000 + 1400000 && store.dealerOwed(hl.id) === 4000000, 'dealer debt: bought 10,4tr; NPK row paid 5tr, Kali row blank = paid in full');
  check(S.items.length === items0 + 1 && qty('Dây tưới') === 2, 'new item with stock');
  const day = S.purchases.find(p => p.importId === r2.id && !p.dealerId);
  check(day && store.purchaseTotal(day) === 1200000, '1,2tr read as 1.200.000');

  // CSV với dấu ; và dòng Cộng: chi phí khác
  const csv = x.parseDelimited(x.decodeText(fixture('chi-khac.csv')));
  const m3 = imp.guessMap(csv[0], 'other');
  check(imp.guessKind(csv[0]) === 'other' && m3.what === 1 && m3.money === 2, 'csv mapped as chi phí khác');
  const pv3 = imp.preview(csv, 0, 'other', m3, {});
  check(pv3.groups.length === 2 && pv3.total === 1450000 && pv3.skipped.length === 1, 'two costs, Cộng row skipped');

  // Huỷ lần nhập hàng: xoá đại lý và món tạo mới
  const kept = await imp.undoImport(S.imports.find(i => i.id === r2.id)); await tick();
  check(!S.dealers.some(d => d.name === 'Đại lý Hai Lúa') && !S.items.some(i => i.name === 'Dây tưới') && S.dealers.length === dealers0 && !kept.length, 'undo purchase import removes created dealer and item');
  // Huỷ lần nhập ca làm: kho và công nợ về như cũ
  await imp.undoImport(S.imports.find(i => i.id === r1.id)); await tick();
  check(S.shifts.length === shifts0 && S.payments.length === pays0 && qty('NPK 16-16-8') === npk0 && S.imports.length === 0, 'undo shift import restores stock and payments');

  // Màn hình: dán từ bảng tính
  await go('#nhap-file');
  check(view().includes('Nhập từ Excel') && view().includes('Tệp › Tải xuống › Microsoft Excel') && view().includes('Hoặc dán từ bảng tính'), 'import page with Google Sheets steps and paste box');
  const ta = $('#i-paste');
  ta.value = 'Ngày\tKhoản chi\tSố tiền\tLô\n12/12/2026\tTiền điện bơm\t350.000\tLô C\n13/12/2026\tThuê máy cày\t"1.500.000"\tLô Mới\n\tTổng\t1.850.000\t';
  ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  $('[data-usepaste]').click(); await tick();
  check($('[data-kind="other"]').getAttribute('aria-pressed') === 'true', 'paste guessed chi phí khác');
  check(view().includes('2 dòng thành 2 khoản chi, tổng 1.850.000') && view().includes('Bỏ qua 1 dòng') && view().includes('Sẽ tạo mới: 1 lô (Lô Mới)'), 'preview of pasted rows: ' + view().slice(view().indexOf('3. Xem trước'), view().indexOf('3. Xem trước') + 160));
  // Đổi cột: bỏ cột Lô thì không còn lô mới
  const sel = $('select[data-map="plots"]'); sel.value = ''; sel.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  check(!view().includes('Sẽ tạo mới'), 'unmapping plots column removes new plot');
  const sel2 = $('select[data-map="plots"]'); sel2.value = '3'; sel2.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  // Lưu cách ghép
  $('#i-mapname').value = 'Sổ chi của tôi';
  $('[data-savemap]').click(); await tick();
  check(S.settings.importMaps.length === 1 && view().includes('Cách ghép cột đã lưu') && view().includes('Sổ chi của tôi'), 'mapping saved');
  // Nhập: hỏi trước khi tạo lô mới
  const cBefore = S.shifts.length;
  $('[data-go]').click(); await tick();
  check($('#ask').open && $('#ask').textContent.includes('Lô Mới'), 'asks before creating new plot');
  $('#ask [data-a="1"]').click(); await tick(120);
  check(S.shifts.length === cBefore + 2 && S.plots.some(p => p.name === 'Lô Mới' && p.importId) && S.imports.length === 1, 'pasted costs imported, plot created');
  check(view().includes('Các lần đã nhập') && view().includes('2 khoản chi') && view().includes('Huỷ lần nhập này'), 'import listed with undo');
  // Dán lại cùng tiêu đề: tự dùng cách ghép đã lưu
  ta.value; const ta2 = $('#i-paste'); ta2.value = 'Ngày\tKhoản chi\tSố tiền\tLô\n14/12/2026\tDầu\t100k\t'; ta2.dispatchEvent(new w.Event('input', { bubbles: true }));
  $('[data-usepaste]').click(); await tick();
  check(view().includes('Đang dùng cách ghép đã lưu "Sổ chi của tôi"'), 'saved mapping reused');
  $('[data-cancel]').click(); await tick();
  // Huỷ lần nhập từ màn hình
  $('[data-undo]').click(); await tick();
  check($('#ask').open && $('#ask').textContent.includes('2 khoản chi'), 'undo asks first');
  $('#ask [data-a="1"]').click(); await tick(120);
  check(S.shifts.length === cBefore && !S.plots.some(p => p.name === 'Lô Mới') && !view().includes('Các lần đã nhập'), 'undo from screen');

  // File mẫu đọc lại được
  const tpl = await x.writeXlsx(imp.templateSheets()).arrayBuffer();
  const back = await x.readXlsx(tpl);
  check(back.map(s => s.name).join('|') === 'Lô|Ca làm|Nhập hàng|Chi phí khác|Hướng dẫn', 'template sheets');
  check(imp.guessKind(back.shift().rows[0]) === 'plots', 'template plot sheet guessed');
  const tm = imp.guessMap(back[0].rows[0], 'shift'), tpv = imp.preview(back[0].rows, 0, 'shift', tm, {});
  const bm = imp.guessMap(back[1].rows[0], 'buy'), bpv = imp.preview(back[1].rows, 0, 'buy', bm, {});
  const om = imp.guessMap(back[2].rows[0], 'other'), opv = imp.preview(back[2].rows, 0, 'other', om, {});
  check(tpv.groups.length === 2 && !tpv.skipped.length && bpv.groups.length === 1 && opv.groups.length === 2, 'template rows import cleanly in all three kinds');
  check(imp.guessKind(back[1].rows[0]) === 'buy' && imp.guessKind(back[0].rows[0]) === 'shift' && imp.guessKind(back[2].rows[0]) === 'other', 'template kinds guessed');
  // Mục khác có Nhập từ Excel; Cài đặt có lối vào
  await go('#cai-dat');
  check($('#view a[href="#nhap-file"]'), 'settings links to import');
  check(store.DATA.includes('imports'), 'imports store synced and backed up');
});

test('không có lỗi ngầm', () => {
  assert.deepEqual(errors, []);
});
