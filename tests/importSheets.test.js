// Lỗi từ buổi dùng thử hộ tiêu: đổi trang trong cùng file Excel vẫn giữ loại "Ca làm".
// File mẫu có 3 trang: Nhat ky 2026 (ca làm), Mua phan thuoc (nhập hàng), Chi khac (chi phí khác).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, fixture, errors } = env;
after(() => env.close());
const view = env.view;

// Chọn file trên màn hình như người dùng bấm "Chọn file trên máy"
async function pick(name) {
  const buf = fixture(name);
  const file = { name, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) };
  const input = $('#i-file');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 40 && !$('#i-sheet'); i++) await tick(50);
  if (!$('#i-sheet')) throw new Error('chưa đọc được file: ' + (document.querySelector('#toast')?.textContent || '') + ' | ' + errors.join(' '));
}
const kindNow = () => $('[data-kind][aria-pressed="true"]')?.dataset.kind;
const sheetTo = async name => {
  const sel = $('#i-sheet');
  sel.value = String([...sel.options].find(o => o.textContent === name).value);
  sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  await tick();
};
const confirm = async () => { assert.ok($('#ask').open); $('#ask [data-a="1"]').click(); await tick(150); };

test('đổi trang trong cùng file thì đoán lại loại sổ', async () => {
  await go('#nhap-file');
  await pick('so-vuon-tieu-2026.xlsx');
  assert.equal(kindNow(), 'shift', 'trang đầu là ca làm');

  await sheetTo('Mua phan thuoc');
  assert.equal(kindNow(), 'buy', 'trang mua phân phải thành Nhập hàng, không giữ Ca làm');
  assert.ok(view().includes('4 lần nhập hàng'), 'xem trước 4 lần nhập hàng');
  assert.ok(!view().includes('thành <b>4 ca làm'), 'không còn 4 ca làm giả');

  await sheetTo('Chi khac');
  assert.equal(kindNow(), 'other', 'trang chi khác thành Chi phí khác');

  // Tự chọn loại thì giữ khi đổi dòng tiêu đề, nhưng đổi trang thì đoán lại
  $('[data-kind="shift"]').click(); await tick();
  const hdr = $('#i-hdr'); hdr.value = '0'; hdr.dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  assert.equal(kindNow(), 'shift', 'loại người dùng tự chọn được giữ');
  await sheetTo('Mua phan thuoc');
  assert.equal(kindNow(), 'buy');
});

test('nhập trang mua phân, nhập lại thì cảnh báo trùng, chi phí khác ghi đúng chữ', async () => {
  const shifts0 = S.shifts.length;
  $('[data-go]').click(); await tick();
  await confirm();  // hỏi tạo đại lý và vật tư mới
  assert.equal(S.purchases.length, 4, '4 lần mua');
  assert.equal(S.shifts.length, shifts0, 'không tạo ca làm nào');
  const imp = S.imports[0];
  assert.equal(imp.sheet, 'Mua phan thuoc');
  assert.ok(imp.sig, 'lưu dấu nội dung trang');
  assert.equal($('#i-sheet').selectedOptions[0].textContent, 'Chi khac', 'nhập xong một trang thì mở luôn trang kế của cùng file');
  $('[data-cancel]').click(); await tick();

  // Chọn lại đúng file đó: báo trùng trước khi nhập
  await pick('so-vuon-tieu-2026.xlsx');
  await sheetTo('Mua phan thuoc');
  assert.ok(view().includes('Trang này đã nhập ngày'), 'báo trước trong phần xem trước');
  assert.ok(view().includes('4 lần nhập hàng giống hệt dữ liệu đã có'), 'báo mục trùng với dữ liệu đang có');
  assert.ok($('[data-go]').disabled && $('[data-go]').textContent.includes('Nhập 0'), 'mặc định bỏ qua mục trùng nên không còn gì để nhập');
  $('#o-dup').checked = false; $('#o-dup').dispatchEvent(new w.Event('change', { bubbles: true })); await tick();
  $('[data-go]').click(); await tick();
  assert.ok($('#ask').open && $('#ask').textContent.includes('bị trùng'), 'hỏi trước khi nhập lại');
  $('#ask [data-a="0"]').click(); await tick(60);
  assert.equal(S.purchases.length, 4, 'chọn Thôi thì không nhập thêm');

  // Trang khác cùng file thì không báo trùng
  await sheetTo('Chi khac');
  assert.ok(!view().includes('Trang này đã nhập ngày'));
  $('[data-go]').click(); await tick(150);
  if ($('#ask').open) await confirm();
  assert.ok(view().includes('4 khoản chi') && !view().includes('4 ca làm'), 'Các lần đã nhập ghi "khoản chi"');
  assert.ok(view().includes('Trang Chi khac'), 'ghi tên trang');
});

test('vật tư nhập từ file chưa có mức báo: hết hàng thì vẫn báo', async () => {
  const it = S.items.find(i => i.importId) || S.items[0];
  assert.ok(!(+it.min > 0), 'vật tư tạo từ file chưa có mức báo');
  assert.equal(store.isLow(it), false, 'còn hàng thì không báo');
  await store.save('moves', { id: 'm-dung-het', itemId: it.id, date: '2026-12-01', qty: -store.itemQty(it.id), price: 0, kind: 'use' });
  await tick();
  assert.equal(store.itemQty(it.id), 0);
  assert.equal(store.isLow(it), true, 'hết hẳn thì báo dù chưa đặt mức');
  const fresh = { id: 'chua-co', name: 'Chưa mua', min: '' };
  assert.equal(store.isLow(fresh), false, 'vật tư chưa từng có hàng thì không báo');
});

test('lịch sử công: ghi lô, không lặp chữ "Đã trả"', async () => {
  await go('#nhap-file');
  await pick('so-vuon-tieu-2026.xlsx');
  assert.equal(kindNow(), 'shift');
  $('[data-go]').click(); await tick();
  if ($('#ask').open) await confirm();
  const w0 = S.workers.find(x => x.importId);
  assert.ok(w0, 'tạo người làm từ file');
  await go('#nhan-cong');
  $(`[data-w="${w0.id}"]`).click(); await tick();
  const txt = $('#sheet').textContent;
  assert.ok(txt.includes('Đã trả · Nhập từ file') && !txt.includes('Đã trả · Đã trả'), 'không lặp chữ: ' + txt.slice(0, 300));
  assert.ok(/Lô \d|Cả vườn/.test(txt), 'mỗi ca ghi lô');
  assert.equal(errors.length, 0, errors.join('\n'));
});
