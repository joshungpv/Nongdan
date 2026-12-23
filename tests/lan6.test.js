// Dùng thử tiêu lần 6 (15/12/2026): phơi chung hai lô chia theo ký, Phơi xong điền ký của lô đã chọn,
// ca hái theo ký trùng ngày với lần ghi tay, khớp trùng theo người làm, giá công thật, số Còn nợ không tràn.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, go, set, errors } = env;
after(() => env.close());
const sales = await import('../js/sales.js');
const { today, addDays } = await import('../js/util.js');
const sheetText = () => env.text($('#sheet'));
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const t = today();
const harvest = (id, plotIds, qty, date = t) => store.save('sales', { id, kind: 'thu', date, seasonId: 'v', plotIds, product: 'Tiêu tươi', qty, note: '' });

test('phơi chung hai lô 250 kg và 300 kg ra 198 kg khô: chia theo số ký tươi mỗi lô', async () => {
  await store.save('seasons', { id: 'v', name: 'Vụ tiêu', from: addDays(t, -200), to: addDays(t, 165) });
  for (const id of ['l1', 'l2']) await store.save('plots', { id, name: 'Lô ' + id.slice(1), crop: 'tieu', trees: 300 });
  await harvest('h1', ['l1'], 250); await harvest('h2', ['l2'], 300);
  await store.save('sales', { id: 'p1', kind: 'phoi', date: t, seasonId: 'v', plotIds: ['l1', 'l2'], from: 'Tiêu tươi', fromQty: 550, product: 'Tiêu khô', qty: 198, note: '' });
  await tick();
  const r = sales.seasonReport(S.seasons[0]);
  const lo = id => r.plots.find(p => p.id === id);
  assert.equal(Math.round(lo('l1').dry), 90, 'Lô 1: 250/550 của 198 kg');
  assert.equal(Math.round(lo('l2').dry), 108, 'Lô 2: 300/550 của 198 kg');
  assert.equal(Math.round(lo('l1').fresh), 0, 'không còn tiêu tươi ảo ở Lô 1');
  assert.equal(Math.round(lo('l2').fresh), 0);
});

test('Phơi xong: điền số ký tươi của lô đã chọn, đổi lô thì đổi số, vượt quá thì hỏi', async () => {
  await harvest('h3', ['l1'], 100, addDays(t, 1)); await tick(5); await harvest('h4', ['l2'], 200, addDays(t, 1));
  await tick();
  const { openDry } = await import('../js/views/dryForm.js');
  openDry(); await tick();
  assert.equal($('#sheet [data-plot="l2"]').getAttribute('aria-pressed'), 'true', 'chọn sẵn lô vừa hái');
  assert.equal($('#d-fqty').value, '200', 'chỉ điền ký tươi của Lô 2, không phải cả 300 kg trong nhà');
  assert.ok(sheetText().includes('Lô 2 còn 200 kg Tiêu tươi chưa phơi'));
  click($('#sheet [data-multi]')); await tick(); // phơi chung: bấm "+ Chọn thêm lô" như ở Thu hoạch (dùng thử 22/12)
  click($('#sheet [data-plot="l1"]')); await tick();
  assert.equal($('#d-fqty').value, '300', 'chọn thêm Lô 1 thì cộng thêm 100 kg');
  click($('#sheet [data-plot="l1"]')); await tick();
  assert.equal($('#d-fqty').value, '200');
  set($('#d-fqty'), '250'); set($('#d-qty'), '90');
  click($('#sheet [data-save]')); await tick(80);
  assert.ok($('#ask').open && $('#ask').textContent.includes('chỉ còn 200 kg'), 'vượt số tươi của lô thì hỏi');
  $('#ask [data-a="0"]').click(); await tick(60);
  assert.ok(!S.sales.some(x => x.kind === 'phoi' && x.fromQty === 250), 'chọn Thôi thì chưa lưu');
  if ($('#sheet').open) $('#sheet').close();
});

test('ca hái trả theo ký trùng ngày với lần ghi tay: hỏi, bấm Ghi thêm thì ghi', async () => {
  await store.save('workers', { id: 'hoa', name: 'Chị Hoa', phone: '', rate: '', rateKg: 2500 });
  const day = addDays(t, 2);
  await harvest('tay', ['l1'], 400, day); await tick();
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift({ id: 'ca-kg', date: day, type: 'thu', plotIds: ['l1'], weather: '', materials: [], labor: [{ workerId: 'hoa', by: 'kg', cong: 120, rate: 2500 }], other: '', otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await tick();
  click($('#sheet [data-save]')); await tick(80);
  assert.ok($('#ask').open, 'hỏi thay vì lặng lẽ bỏ qua');
  const q = $('#ask').textContent;
  assert.ok(q.includes('400 kg') && q.includes('120 kg') && q.includes('Ghi thêm'), q);
  $('#ask [data-a="1"]').click(); await tick(100);
  const auto = S.sales.find(x => x.shiftId === 'ca-kg');
  assert.ok(auto && auto.qty === 120, 'Ghi thêm thì ghi 120 kg vào Thu hoạch');
});

test('lô đó ngày đó ghi tay hai lần: hộp hỏi nêu tổng số ký ghi tay', async () => {
  const day = addDays(t, 4);
  await harvest('tay-a', ['l2'], 150, day); await harvest('tay-b', ['l2'], 250, day); await tick();
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift({ id: 'ca-kg2', date: day, type: 'thu', plotIds: ['l2'], weather: '', materials: [], labor: [{ workerId: 'hoa', by: 'kg', cong: 80, rate: 2500 }], other: '', otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await tick();
  click($('#sheet [data-save]')); await tick(80);
  const q = $('#ask').textContent;
  assert.ok(q.includes('400 kg') && q.includes('(2 lần)') && q.includes('80 kg'), q);
  $('#ask [data-a="0"]').click(); await tick(100);
  assert.ok(!S.sales.some(x => x.shiftId === 'ca-kg2'), 'chọn Thôi thì giữ như ghi tay');
});

test('Các lần ghi trong vụ: cùng ngày thì lần ghi sau đứng trên', async () => {
  const day = addDays(t, 3);
  await harvest('truoc', ['l1'], 10, day); await tick(5);
  await harvest('sau', ['l2'], 20, day); await tick();
  const ids = sales.seasonReport(S.seasons[0]).entries.filter(x => x.date === day).map(x => x.id);
  assert.deepEqual(ids, ['sau', 'truoc']);
});

test('Nhân công ghi giá công theo các ca, không theo giá mặc định', async () => {
  await store.save('workers', { id: 'nam', name: 'Chú Năm', phone: '', rate: 350000, rateKg: '' });
  const ca = (id, cong, rate) => store.saveShift({ id, date: addDays(t, -5), type: 'bon', plotIds: ['l1'], weather: '', materials: [], labor: [{ workerId: 'nam', by: 'cong', cong, rate }], other: 0, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await ca('n1', 3, 300000); await ca('n2', 1, 350000); await tick();
  await go('#nhan-cong');
  const line = env.text($('[data-w="nam"]'));
  assert.ok(line.includes('4 công · giá 300.000–350.000 đ/công · 1.250.000 đ'), line);
  assert.ok(!line.includes('giá 350.000 đ/công'));
});

test('số Còn nợ đại lý nằm riêng một dòng, không tràn khung', async () => {
  await store.save('dealers', { id: 'bt', name: 'Đại lý Ba Tâm', phone: '' });
  const { renderDealers } = await import('../js/views/dealers.js');
  const box = env.w.document.createElement('div'); env.w.document.body.append(box);
  renderDealers(box);
  click(box.querySelector('[data-dealer="bt"]')); await tick();
  box.remove();
  const big = $('#sheet .big-num');
  assert.ok(big && big.parentElement.classList.contains('wide'), 'ô Còn nợ chiếm cả dòng');
  const css = (await import('node:fs')).readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  assert.ok(/\.g2 \.big-num\{[^}]*white-space:nowrap/.test(css) && /\.g2>\*\{min-width:0\}/.test(css), 'số không xuống dòng, ô không đẩy rộng khung');
  if ($('#sheet').open) $('#sheet').close();
});

test('nút đã khoá (như "Nhập 0") không tô màu như nút bấm được', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../app.css', import.meta.url), 'utf8');
  assert.ok(/\.btn\.pri:disabled[^{]*\{[^}]*background:var\(--bg2\)[^}]*color:var\(--mut\)/.test(css));
});

test('nhập lại: cùng ngày, cùng số tiền nhưng khác người làm thì không phải trùng', async () => {
  const { markDups } = await import('../js/importExtra.js');
  const g = (name) => ({ date: addDays(t, -5), type: 'bon', total: 900000, plots: ['Lô 1'], labor: [{ name, cong: 3, rate: 300000 }] });
  const groups = [g('Chú Năm'), g('Anh Sáu')];
  assert.equal(markDups('shift', groups), 1);
  assert.deepEqual(groups.map(x => x.dup), [true, false]);
});

test('không có lỗi ngầm', () => assert.deepEqual(errors, []));
