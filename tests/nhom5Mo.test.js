// Dùng thử 29/12/2026, tổ 5 nhà không đăng nhập: anh Tư lỡ gửi file sao lưu vào nhóm Zalo, cô Lan bấm mở.
// Hộp hỏi chỉ ghi "Thay toàn bộ dữ liệu…", bấm Thay là sổ sầu riêng của cô mất hết, không lấy lại được.
// Nay hộp hỏi nói file là sổ của vườn nào, khác sổ trên máy thì cảnh báo, và app giữ sổ cũ 30 ngày để lấy lại.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go } = env;
after(() => env.close());
const bk = await import('../js/backup.js');
const rs = await import('../js/restoreSafe.js');

async function openFile(json, input = '#importFile') {
  const inp = $(input);
  const f = new env.w.File([json], 'nongdan.json', { type: 'application/json' });
  if (!f.text) f.text = async () => json;
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  inp.dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick(30);
}

test('mở file của vườn khác: hỏi rõ của ai, giữ sổ cũ, lấy lại được', async () => {
  // Sổ anh Tư, tải ra file
  await store.setSettings({ gardenName: 'Vườn tiêu anh Tư' });
  for (const n of ['Lô nhà', 'Lô suối', 'Lô đồi']) await store.save('plots', { id: n, name: n, crop: 'tieu', trees: 400 });
  const fileTu = JSON.stringify(bk.snapshot());
  // Máy cô Lan có sổ riêng
  for (const p of [...S.plots]) await store.remove('plots', p.id);
  await store.setSettings({ gardenName: 'Vườn sầu riêng cô Lan' });
  await store.save('plots', { id: 'ri6', name: 'Sầu riêng Ri6', crop: 'sau_rieng', trees: 120 });
  await store.save('workers', { id: 'w1', name: 'Anh Khang', phone: '0919 345 678', rate: 300000 });
  await go('#cai-dat');
  await openFile(fileTu);
  const q = text($('#ask'));
  assert.ok($('#ask').open && q.includes('Thay toàn bộ'));
  assert.match(q, /sổ của "Vườn tiêu anh Tư".*3 lô/);
  assert.match(q, /khác với sổ trên máy "Vườn sầu riêng cô Lan" \(1 lô/);
  assert.match(q, /giữ sổ cũ trên máy 30 ngày/);
  $('#ask [data-a="1"]').click(); await tick(150);
  assert.equal(S.settings.gardenName, 'Vườn tiêu anh Tư');
  assert.equal(S.plots.length, 3);
  // Hôm nay nhắc ngay, có nút lấy lại
  await go('#hom-nay');
  assert.match(text($('#view')), /mở file sao lưu "Vườn tiêu anh Tư", thay sổ "Vườn sầu riêng cô Lan"/);
  $('#view [data-undoopen]').click(); await tick(20);
  assert.match(text($('#ask')), /Lấy lại sổ "Vườn sầu riêng cô Lan"/);
  $('#ask [data-a="1"]').click(); await tick(150);
  assert.equal(S.settings.gardenName, 'Vườn sầu riêng cô Lan');
  assert.deepEqual(S.plots.map(p => p.name), ['Sầu riêng Ri6']);
  assert.equal(S.workers[0].phone, '0919 345 678');
  assert.equal(rs.undoNow(), null, 'lấy lại xong thì thôi giữ');
});

test('cùng vườn (file của chính mình): hỏi thường, vẫn giữ sổ cũ; quá 30 ngày thì bỏ', async () => {
  const mine = JSON.stringify(bk.snapshot());
  await store.save('plots', { id: 'mono', name: 'Sầu riêng Monthong', crop: 'sau_rieng', trees: 80 });
  await go('#cai-dat');
  await openFile(mine);
  const q = text($('#ask'));
  assert.doesNotMatch(q, /khác với sổ trên máy/);
  assert.match(q, /Thay toàn bộ dữ liệu trên máy \(2 lô/);
  $('#ask [data-a="1"]').click(); await tick(150);
  assert.equal(S.plots.length, 1);
  await go('#cai-dat');
  assert.match(text($('#view')), /Sổ "Vườn sầu riêng cô Lan" còn giữ tới/);
  await go('#hom-nay');
  assert.doesNotMatch(text($('#view')), /Lấy lại sổ cũ/, 'cùng tên vườn thì Hôm nay không nhắc');
  assert.equal(rs.undoNow(Date.now() + 31 * 864e5), null);
});

test('máy trống: hỏi một câu ngắn có tên vườn, không giữ gì', async () => {
  const f = JSON.stringify(bk.snapshot());
  const db = await import('../js/db.js');
  for (const s of store.DATA) await db.clear(s);
  await store.load(); store.emit(); await go('#hom-nay');
  await openFile(f, '#welcomeFile');
  assert.match(text($('#ask')), /Mở file sao lưu của "Vườn sầu riêng cô Lan"/);
  $('#ask [data-a="1"]').click(); await tick(150);
  assert.equal(S.plots.length, 1);
  assert.equal(rs.undoNow(), null);
});
