// Dùng thử 2.1.0 (21/12/2026), vai anh Hai trồng tiêu: sửa các chỗ vướng khi nhập Excel vào vườn mới.
// Lô mới từ file đoán là tiêu (không thành "Cây khác") và nhắc nhập số trụ; đọc được trang danh sách lô;
// năm trồng không thành 2.015; sơ đồ, Cài đặt nói trụ cho lô tiêu; nhắc khi số hàng × số trụ khác số trụ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, $$, text, go, set, fixture } = env;
after(() => env.close());
const view = env.view;
const imp = await import('../js/importer.js');
const { guessCrop, cropOf } = await import('../js/importPlots.js');

async function pickBuf(name) {
  if ($('[data-cancel]')) { $('[data-cancel]').click(); await tick(); }
  const b = fixture(name), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const input = $('#i-file');
  Object.defineProperty(input, 'files', { value: [{ name, arrayBuffer: async () => buf }], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && !$('#i-sheet'); i++) await tick(50);
}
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
  if ($('#ask').open) $('#ask [data-a="1"]').click();
  await tick(250);
};
const plot = n => S.plots.find(p => p.name === n);

test('đoán cây trồng theo chữ trong file, không nhầm "chi tiêu", "mục tiêu"', () => {
  assert.equal(guessCrop([{ name: 'Nhật ký', rows: [['Ngày', 'Công việc'], ['1/1', 'Hái tiêu']] }]), 'tieu');
  assert.equal(guessCrop([{ name: 'Sổ cà phê', rows: [['Ngày', 'Việc'], ['1/1', 'Tưới']] }]), 'ca_phe');
  assert.equal(guessCrop([{ name: 'Sổ chi tiêu', rows: [['Mục tiêu năm', 'Tiêu thụ điện']] }]), 'khac');
  assert.equal(cropOf('Hồ tiêu'), 'tieu');
  assert.equal(cropOf('Sầu riêng Ri6'), 'sau_rieng');
  assert.equal(cropOf(''), '');
});

test('vườn mới nhập sổ không có trang lô: lô mới đoán là tiêu, chọn lại được, rồi nhắc nhập số trụ', async () => {
  await go('#nhap-file');
  await pickBuf('so-vuon-tieu-2026.xlsx');
  assert.equal(kindNow(), 'shift');
  const crop = $('#o-crop');
  assert.ok(crop, 'có ô chọn cây trồng cho lô mới');
  assert.equal(crop.value, 'tieu', 'file ghi "Hái tiêu" nên đoán tiêu');
  assert.match(view(), /Cây trồng của 3 lô mới/);
  await sheetTo('Mua phan thuoc');
  await importNow();
  // trang kế: Chi khac (không có lô) rồi Nhat ky
  for (let i = 0; i < 3 && $('#i-sheet'); i++) await importNow();
  assert.deepEqual(S.plots.map(p => [p.name, p.crop]).sort(), [['Lô 1', 'tieu'], ['Lô 2', 'tieu'], ['Lô 3', 'tieu']], 'không còn "Cây khác"');
  const card = $('#view .trees-card');
  assert.ok(card, 'nhập xong nhắc nhập số trụ');
  assert.match(text(card), /3 lô từ file chưa có số trụ/);
  const ins = $$('#view [data-trees]');
  set(ins[0], '600'); set(ins[1], '1.200');
  $('#view [data-savetrees]').click(); await tick(150);
  assert.equal(S.plots.filter(p => +p.trees > 0).length, 2);
  assert.ok(S.plots.some(p => p.trees === 1200), '1.200 đọc là 1200');
  assert.match(text($('#view .trees-card')), /1 lô từ file chưa có số trụ/, 'còn một lô thì vẫn nhắc');
});

test('trang danh sách lô: đoán đúng loại sổ, năm trồng để nguyên, tạo lô tiêu có số trụ và sơ đồ', async () => {
  await go('#nhap-file');
  await pickBuf('so-vuon-tieu-lo-vuon.xlsx');
  assert.equal(sheetNow(), 'Lô vườn', 'mở trang lô trước');
  assert.equal(kindNow(), 'plots', 'nhận ra là danh sách lô, không phải ca làm');
  const v = view();
  assert.match(v, /2015/);
  assert.doesNotMatch(v, /2\.015/, 'năm trồng không có dấu chấm');
  assert.match(v, /3 dòng thành 3 lô/);
  assert.match(v, /Lô nhà.*Lô mới · Tiêu · 600 trụ · 20 hàng × 30 trụ · trồng 2015/);
  assert.ok(!$('#o-crop'), 'trang lô ghi sẵn cây trồng thì không hỏi');
  await importNow();
  const nha = plot('Lô nhà');
  assert.deepEqual([nha.crop, nha.trees, nha.rows, nha.cols, nha.year], ['tieu', 600, 20, 30, '2015']);
  assert.equal(plot('Lô đồi').trees, 800);
  assert.equal(sheetNow(), 'Nhật ký 2026', 'nhập lô xong mở trang ca làm');
  assert.doesNotMatch(view(), /Sẽ tạo mới:[^.]*\d lô/, 'ca làm dùng lô vừa nhập, không tạo lô trùng');
});

test('trang lô với lô đã có: chỉ điền phần trống, huỷ lần nhập thì trả lại như cũ', async () => {
  await go('#nhap-file');
  const lo1 = plot('Lô 1');
  const before = { ...lo1 };
  set($('#i-paste'), 'Tên lô\tCây trồng\tSố trụ\tNăm trồng\nLô 1\tTiêu\t999\t2016\nLô mới tinh\tCà phê\t\t');
  $('[data-usepaste]').click(); await tick();
  assert.equal(kindNow(), 'plots');
  assert.match(view(), /Lô 1.*Đã có, điền thêm: trồng 2016/, 'số trụ đã có thì không ghi đè');
  await importNow();
  assert.equal(plot('Lô 1').trees, before.trees, 'giữ số trụ đã nhập tay');
  assert.equal(plot('Lô 1').year, '2016');
  assert.equal(plot('Lô mới tinh').crop, 'ca_phe');
  const last = imp.importsList()[0];
  await imp.undoImport(last); await tick(100);
  assert.equal(plot('Lô 1').year, before.year || '', 'huỷ thì trả năm trồng cũ');
  assert.ok(!plot('Lô mới tinh'), 'huỷ thì xoá lô tạo mới');
});

test('Cài đặt: lô tiêu nói trụ ở mọi chỗ, nhắc khi số hàng × số trụ khác số trụ', async () => {
  await go('#cai-dat');
  $(`#view [data-plot="${plot('Lô nhà').id}"]`).click(); await tick();
  const b = $('#sheet');
  assert.match(text(b), /nhập số trụ của hàng dài nhất, chỗ không có trụ/);
  assert.match(text(b), /Mở sơ đồ trụ/);
  const hint = b.querySelector('[data-lhint]');
  assert.equal(hint.hidden, true, '20 × 30 = 600 khớp số trụ');
  set(b.querySelector('#p-cols'), '32');
  assert.equal(hint.hidden, false);
  assert.match(text(hint), /20 hàng × 32 trụ = 640 trụ, khác số trụ của lô \(600\)/);
  const crop = b.querySelector('#p-crop');
  crop.value = 'khac'; crop.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.match(text(b), /nhập số cây của hàng dài nhất, chỗ không có cây/);
  assert.match(text(b), /Mở sơ đồ cây/);
  b.close();
});

test('sơ đồ: việc ở lô cây khác ghi "cây", lô tiêu ghi "trụ"', async () => {
  await store.save('plots', { id: 'k1', name: 'Lô bơ', crop: 'khac', trees: 20, rows: 4, cols: 5 });
  const { savePost } = await import('../js/posts.js');
  await savePost(plot('Lô bơ'), 1, 1, { status: 'benh', job: 'Phun thuốc gốc' });
  await go('#so-do'); await tick();
  assert.match(view(), /Việc theo cây chưa làm/);
  await savePost(plot('Lô nhà'), 3, 12, { status: 'benh', job: 'Tưới gốc' });
  await go('#hom-nay'); await go('#so-do'); await tick();
  assert.match(view(), /Việc theo trụ, cây chưa làm/);
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
