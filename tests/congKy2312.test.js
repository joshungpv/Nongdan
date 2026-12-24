// Dùng thử 23/12/2026, vai bà Ba: người hái trả theo ký. Ghi nhầm vào ô công, sửa lại thì không được mất giá,
// lưu dòng có số mà không có giá thì phải hỏi (trước đây lưu 0 đ và ghi người hái "Đã trả đủ").
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, set } = env;
after(() => env.close());
const { openShift } = await import('../js/views/shiftForm.js');
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const row = i => $$('#sheet [data-l="workerId"]')[i].closest('[data-i]');

test('ca hái: người có sẵn giá mỗi ký thì chọn sẵn "ký", dòng sau theo dòng trên', async () => {
  await store.save('plots', { id: 'cp', name: 'Cà phê nhà', crop: 'ca_phe', trees: 1100 });
  await store.save('workers', { id: 'lan', name: 'Chị Lan', phone: '', rate: 300000, rateKg: 2000 });
  await store.save('workers', { id: 'tung', name: 'Anh Tùng', phone: '', rate: '', rateKg: '' });
  openShift(null, { type: 'thu', plotIds: ['cp'] }); await tick();
  click($('#sheet [data-add-l]')); await tick();
  set(row(0).querySelector('[data-l="workerId"]'), 'lan', 'change'); await tick();
  assert.equal(row(0).querySelector('[data-l="by"]').value, 'kg', 'Chị Lan có giá ký: chọn sẵn ký');
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '2.000');
  click($('#sheet [data-add-l]')); await tick();
  assert.equal(row(1).querySelector('[data-l="by"]').value, 'kg', 'dòng thứ hai theo dòng trên');
  click($('#sheet [data-close2]') || $('#sheet .icon')); await tick();
});

test('đổi "công" sang "ký" giữ giá đã gõ; lưu dòng không có giá thì hỏi lại', async () => {
  await store.saveShift({ id: 'h1', date: '2026-12-05', type: 'thu', plotIds: ['cp'], weather: '', materials: [], other: 0, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '',
    labor: [{ workerId: 'tung', by: 'cong', cong: 350, rate: 2000 }] });
  await tick();
  openShift(S.shifts.find(s => s.id === 'h1')); await tick();
  set(row(0).querySelector('[data-l="by"]'), 'kg', 'change'); await tick();
  assert.equal(row(0).querySelector('[data-l="cong"]').value, '350');
  assert.equal(row(0).querySelector('[data-l="rate"]').value, '2.000', 'giá tự gõ không bị xoá');
  click($('#sheet [data-save]')); await tick(80);
  assert.ok(!$('#ask').open, 'đủ số, đủ giá thì không hỏi');
  const l = S.shifts.find(s => s.id === 'h1').labor[0];
  assert.deepEqual([l.by, l.cong, l.amount], ['kg', 350, 700000]);

  // Xoá giá rồi lưu: hỏi, bấm Thôi thì không lưu
  openShift(S.shifts.find(s => s.id === 'h1')); await tick();
  set(row(0).querySelector('[data-l="rate"]'), '');
  click($('#sheet [data-save]')); await tick();
  assert.ok($('#ask').open, 'thiếu giá thì hỏi');
  assert.match(env.text($('#ask')), /Anh Tùng chưa có giá mỗi ký, tiền công sẽ là 0 đ/);
  click($('#ask [data-a="0"]')); await tick();
  assert.equal(S.shifts.find(s => s.id === 'h1').labor[0].amount, 700000, 'Thôi thì giữ nguyên ca cũ');
});

test('quá 3 công một người một ngày thì hỏi có phải số ký hái', async () => {
  openShift(null, { type: 'thu', plotIds: ['cp'] }); await tick();
  click($('#sheet [data-add-l]')); await tick();
  set(row(0).querySelector('[data-l="workerId"]'), 'tung', 'change'); await tick();
  set(row(0).querySelector('[data-l="by"]'), 'cong', 'change'); await tick();
  set(row(0).querySelector('[data-l="cong"]'), '350'); set(row(0).querySelector('[data-l="rate"]'), '2.000');
  click($('#sheet [data-save]')); await tick();
  assert.ok($('#ask').open);
  assert.match(env.text($('#ask')), /Anh Tùng ghi 350 công trong một ngày\. Nếu đó là số ký hái thì đổi "công" thành "ký"/);
  click($('#ask [data-a="0"]')); await tick();
});
