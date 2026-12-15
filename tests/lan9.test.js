// Sửa sau lần dùng thử 9 trên v26: lời nhắc hiện trên biểu mẫu đang mở, trang Dữ liệu của bạn dễ đọc,
// Cài đặt và Đồng bộ nói giống trang dữ liệu, ví dụ tìm nơi tìm được, toạ độ dễ đọc.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, store, tick, $, $$, text, view, go, set } = env;
after(() => env.close());
globalThis.fetch = async () => ({ ok: true, json: async () => ({ current: {}, daily: { time: [] } }) });
const ui = await import('../js/ui.js');

test('lời nhắc nằm trong hộp đang mở, rồi về chỗ cũ khi đóng', async () => {
  const body = ui.sheet('Thử', '<p>biểu mẫu</p>');
  ui.toast('Nhập số ký');
  assert.equal($('#toast').parentElement, $('#sheet'), 'nằm trong biểu mẫu');
  assert.ok($('#toast').classList.contains('on'));
  // Mở lại biểu mẫu khác không làm mất lời nhắc
  ui.sheet('Thử 2', '<p>khác</p>');
  assert.ok($('#toast'), 'lời nhắc vẫn còn');
  assert.equal($('#toast').parentElement, w.document.body);
  // Hộp hỏi lại nằm trên biểu mẫu thì lời nhắc vào hộp hỏi
  const p = ui.ask('Xoá?');
  ui.toast('Trên hộp hỏi');
  assert.equal($('#toast').parentElement, $('#ask'));
  $('#ask [data-a="0"]').click(); await p;
  ui.closeSheet();
  ui.toast('Không có hộp nào mở');
  assert.equal($('#toast').parentElement, w.document.body);
  assert.ok(body);
});

test('Ghi bán thiếu số ký: lời nhắc hiện trên biểu mẫu', async () => {
  await go('#thu-hoach');
  $('#view [data-sale]').click(); await tick();
  set($('#s-product'), 'Tiêu khô');
  $('#sheet [data-save]').click(); await tick(20);
  assert.ok($('#sheet').open, 'chưa lưu');
  assert.equal($('#toast').parentElement, $('#sheet'));
  assert.ok(text($('#toast')).includes('Nhập số ký và giá mỗi ký'), text($('#toast')));
  ui.closeSheet();
});

test('trang Dữ liệu của bạn: tóm tắt ngắn, chi tiết gập lại, không còn chữ khó', async () => {
  await store.setSettings({ lat: 12.67, lon: 108.04, place: 'Buôn Ma Thuột' });
  await go('#du-lieu');
  const v = view();
  assert.ok(v.includes('Nói ngắn gọn'));
  assert.ok($$('#view details.more').length >= 3, 'phần chi tiết gập lại');
  assert.ok(!$$('#view details.more').some(d => d.open), 'mặc định đóng');
  for (const x of ['IP', 'Google Fonts', 'cookie', 'Hạn chế', 'Đang lưu'])
    assert.ok(!v.includes(x), `không còn "${x}"`);
  assert.ok(v.includes('Đã lưu'));
});

test('Thời tiết: ví dụ tìm được, toạ độ dễ đọc', async () => {
  await go('#thoi-tiet');
  const q = $('#q');
  assert.ok(q.placeholder.includes('Buôn Ma Thuột') && !q.placeholder.includes("M'gar"));
  const v = view();
  assert.ok(v.includes('12,67 ; 108,04'), v.slice(0, 400));
  assert.ok(!v.includes('(12,67, 108,04)'));
  await store.setSettings({ lat: null, lon: null, place: '' });
});

test('Cài đặt và Đồng bộ nói rõ bảng tính nằm trên máy chủ của Google', async () => {
  await go('#cai-dat');
  assert.ok(view().includes('máy chủ của Google') && !view().includes('không qua máy chủ nào khác'));
  const { openSync } = await import('../js/views/sync.js');
  openSync();
  await tick(20);
  const s = text($('#sheet'));
  assert.ok(s.includes('máy chủ của Google') && !s.includes('không qua máy chủ nào khác'));
  ui.closeSheet();
});
