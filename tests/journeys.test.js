// Năm luồng chính bà con dùng hằng ngày. Chạy: npm test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, text, view, go, fire, set, fixture, errors } = env;
after(() => env.close());

const itemByName = name => S.items.find(i => i.name === name);
const qty = name => store.itemQty(itemByName(name).id);

test('mở vườn mẫu', async () => {
  assert.ok(view().includes('Mở file sao lưu'), 'màn chào có nút mở file sao lưu');
  assert.ok($('#view a[href="#nhap-file"]'), 'màn chào có lối vào Nhập từ Excel');
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  assert.equal(S.plots.length, 3);
  assert.ok(S.recipes.some(r => r.name === 'Phun rệp sáp'));
});

test('1. ghi ca làm theo công thức thì kho tự trừ', async () => {
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(null, { type: 'phun' }); await tick(10);
  const body = $('#sheet .sh-body');
  const recipe = S.recipes.find(r => r.name === 'Phun rệp sáp');
  set(body.querySelector('[data-k=recipeId]'), recipe.id); await tick(10);
  set(body.querySelector('[data-k=tanks]'), '3'); await tick(10);
  assert.ok(body.querySelectorAll('#mats .line').length > 0, 'công thức điền vật tư');
  body.querySelector('[data-add-l]').click(); await tick(10);
  set(body.querySelector('#labs select'), S.workers[0].id); await tick(10);
  const before = S.shifts.length, rep0 = qty('Thuốc trừ rệp');
  body.querySelector('[data-save]').click(); await tick(100);
  assert.equal(S.shifts.length, before + 1);
  const sh = S.shifts.at(-1);
  assert.equal(sh.type, 'phun');
  assert.ok(sh.materials.length > 0 && sh.labor.length === 1);
  const used = sh.materials.find(m => m.itemId === itemByName('Thuốc trừ rệp').id)?.qty || 0;
  assert.ok(used > 0, 'ca làm có dùng thuốc trừ rệp');
  assert.equal(qty('Thuốc trừ rệp'), rep0 - used, 'kho trừ đúng số đã dùng');
});

test('2. nhập hàng của đại lý mới, trả trước một phần, còn nợ', async () => {
  await go('kho');
  $('#view [data-buy]').click(); await tick(10);
  set($('#b-dealer'), '_new', 'change'); await tick(10);
  set($('#b-newdealer'), 'Đại lý Út Mến');
  let ln = $('#sheet .line.buy');
  set(ln.querySelector('[data-f=itemId]'), itemByName('NPK 16-16-8').id, 'change'); await tick(5);
  ln = $('#sheet .line.buy');
  ln.querySelector('[data-f=qty]').value = '100';
  set(ln.querySelector('[data-f=price]'), '1.900.000');
  $('#sheet [data-addline]').click(); await tick(5);
  const l2 = $$('#sheet .line.buy')[1];
  l2.querySelector('[data-f=itemId]').value = itemByName('Kali').id;
  l2.querySelector('[data-f=qty]').value = '50';
  set(l2.querySelector('[data-f=price]'), '750000');
  assert.equal($('#b-total').textContent, '2.650.000 đ');
  $('#sheet [data-pay=mot]').click(); await tick(5);
  set($('#b-paid'), '650000');
  const npk0 = qty('NPK 16-16-8'), np = S.purchases.length;
  $('#sheet [data-save]').click(); await tick(80);
  const um = S.dealers.find(d => d.name === 'Đại lý Út Mến');
  assert.ok(um, 'đại lý mới được tạo');
  assert.equal(S.purchases.length, np + 1);
  assert.equal(S.purchases.at(-1).paidNow, 650000);
  assert.equal(store.dealerOwed(um.id), 2000000, 'còn nợ 2 triệu');
  assert.equal(qty('NPK 16-16-8'), npk0 + 100, 'kho cộng thêm');
  assert.ok(!$('#sheet').open);
});

test('3. trả công cho thợ thì hết nợ công', async () => {
  await go('nhan-cong');
  const row = $('#view [data-w]');
  assert.ok(row, 'có người làm trong danh sách');
  const wid = row.dataset.w;
  const owed0 = store.owed(wid);
  assert.ok(owed0 > 0, 'thợ đang có tiền công chưa trả');
  row.click(); await tick(10);
  $('#sheet [data-pay]').click(); await tick(10);
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(store.owed(wid), 0, 'trả hết nợ công');
});

test('4. tải file sao lưu, xoá sạch rồi mở lại file', async () => {
  const bk = await import('../js/backup.js');
  const snap = JSON.stringify(bk.snapshot());
  const counts = Object.fromEntries(store.DATA.map(s => [s, S[s].length]));
  const owed = store.dealerOwedTotal();
  const dbm = await import('../js/db.js');
  for (const s of store.DATA) await dbm.clear(s);
  await store.load(); store.emit(); await go('hom-nay');
  assert.equal(S.plots.length, 0);
  assert.ok(view().includes('Mở file sao lưu'), 'về màn chào sau khi xoá');
  const inp = $('#welcomeFile');
  const f = new env.w.File([snap], 'nongdan.json', { type: 'application/json' });
  if (!f.text) f.text = async () => snap;
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  fire(inp, 'change'); await tick(30);
  assert.ok($('#ask').open && text($('#ask')).includes('Thay toàn bộ'), 'hỏi trước khi thay dữ liệu');
  $('#ask [data-a="1"]').click(); await tick(150);
  for (const s of store.DATA) assert.equal(S[s].length, counts[s], `bảng ${s} mở lại đủ`);
  assert.equal(store.dealerOwedTotal(), owed, 'nợ đại lý giữ nguyên');
});

test('5. nhập sổ Excel, kho trừ đúng, huỷ lần nhập thì về như cũ', async () => {
  const imp = await import('../js/importer.js');
  const x = await import('../js/xlsx.js');
  const buf = fixture('so-vuon.xlsx');
  const sheets = await x.readXlsx(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  const rows = sheets[0].rows;
  const hdr = imp.guessHeader(rows);
  const hs = rows[hdr].map(String);
  assert.equal(imp.guessKind(hs), 'shift');
  const pv = imp.preview(rows, hdr, 'shift', imp.guessMap(hs, 'shift'), { useStock: true, laborPaid: true });
  assert.equal(pv.groups.length, 3);
  const npk0 = qty('NPK 16-16-8'), shifts0 = S.shifts.length;
  const r = await imp.commit(pv, 'so-vuon.xlsx'); await tick();
  assert.equal(S.shifts.length, shifts0 + 3);
  assert.equal(qty('NPK 16-16-8'), npk0 - 200);
  await imp.undoImport(S.imports.find(i => i.id === r.id)); await tick();
  assert.equal(S.shifts.length, shifts0);
  assert.equal(qty('NPK 16-16-8'), npk0);
});

test('không có lỗi ngầm', () => {
  assert.deepEqual(errors, []);
});
