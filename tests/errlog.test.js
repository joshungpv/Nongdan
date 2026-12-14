// Nhật ký lỗi trên máy: ghi lỗi, che thông tin riêng, xem và gửi đúng chữ đang thấy.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, text, view, go, shared, errors } = env;
after(() => env.close());
const L = await import('../js/errlog.js');

test('che đường dẫn Sheets, mã bí mật, số điện thoại', async () => {
  await store.setSettings({ sheetUrl: 'https://script.google.com/macros/s/AKfyc123/exec', sheetKey: 'bi-mat-cua-sau' });
  const s = L.clean('Gửi lỗi tới https://script.google.com/macros/s/AKfyc123/exec?key=bi-mat-cua-sau, gọi 0901 234 567, mã bi-mat-cua-sau, https://x.vn/a?token=1');
  assert.ok(!s.includes('AKfyc123') && !s.includes('bi-mat-cua-sau') && !s.includes('234 567') && !s.includes('token=1'), s);
  assert.ok(s.includes('(số)') && s.includes('https://x.vn/a'), s);
});

test('ghi lỗi trang, gộp lỗi lặp lại, giữ tối đa 50', () => {
  L.clearErrors();
  const e = new Error('Không đọc được kho');
  w.dispatchEvent(new w.ErrorEvent('error', { error: e, message: e.message }));
  w.dispatchEvent(new w.ErrorEvent('error', { error: e, message: e.message }));
  const a = L.list();
  assert.equal(a.length, 1);
  assert.equal(a[0].n, 2);
  assert.equal(a[0].where, 'lỗi trang');
  for (let i = 0; i < 60; i++) L.logError(new Error('lỗi ' + i), 'thử');
  assert.equal(L.list().length, 50);
  assert.equal(L.list().at(-1).msg, 'lỗi 59');
});

test('Cài đặt: xem nhật ký, gửi đúng chữ đang thấy, rồi xoá', async () => {
  L.clearErrors();
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  L.logError(new Error('Lỗi khi lưu ca làm'), 'thử');
  await go('cai-dat');
  assert.ok(view().includes('Máy đã ghi lại 1 lỗi'), view().slice(-300));
  $('#view [data-errors]').click(); await tick();
  const shown = $('#err-text').value;
  assert.ok(shown.includes('Nhật ký lỗi Nongdan') && shown.includes('Lỗi khi lưu ca làm'));
  for (const name of [...S.plots, ...S.workers, ...S.dealers].map(x => x.name)) assert.ok(!shown.includes(name), `không có tên ${name}`);
  $('#sheet [data-errshare]').click(); await tick();
  assert.equal(shared.data?.text, shown, 'chia sẻ đúng chữ trên màn hình');
  assert.equal(shared.copied, shown, 'chép sẵn để dán vào Zalo');
  $('#sheet [data-errclear]').click(); await tick();
  assert.ok($('#ask').open);
  $('#ask [data-a="1"]').click(); await tick(80);
  assert.equal(L.list().length, 0);
  assert.ok(view().includes('Chưa ghi lại lỗi nào'), 'thẻ cập nhật sau khi xoá');
  assert.ok(!text($('#view')).includes('Có lỗi'));
});

test('không có lỗi ngầm', () => {
  assert.deepEqual(errors, []);
});
