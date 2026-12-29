// Dùng thử 29/12/2026, tổ 5 nhà: máy anh Sáu dùng chung với con. Con mở app là thấy hết nợ công, nợ đại lý,
// và Xoá toàn bộ dữ liệu chỉ hỏi một lần. Nay có khoá bằng mã (tuỳ chọn), và xoá sổ thật phải gõ XOA.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go, set } = env;
after(() => env.close());
const lock = await import('../js/appLock.js');
const { forgotLock } = await import('../js/views/lockForgot.js');

test('xoá toàn bộ phải gõ XOA, gõ sai thì nút xoá không bấm được', async () => {
  await store.setSettings({ gardenName: 'Vườn anh Sáu' });
  await store.save('plots', { id: 'p1', name: 'Vườn tiêu', crop: 'tieu', trees: 700 });
  await go('#cai-dat');
  $('#view [data-wipe]').click(); await tick();
  const ok = $('#ask [data-a="1"]');
  assert.ok(ok.disabled);
  set($('#ask-word'), 'xo'); assert.ok(ok.disabled);
  set($('#ask-word'), 'xoá'); assert.ok(!ok.disabled, 'gõ xoá có dấu cũng được');
  $('#ask [data-a="0"]').click(); await tick(30);
  assert.equal(S.plots.length, 1, 'bấm Thôi thì không xoá gì');
});

test('đặt mã khoá ở Cài đặt, mã chỉ nằm trên máy (không vào file sao lưu)', async () => {
  await go('#cai-dat');
  assert.match(text($('#view')), /Khoá app bằng mã/);
  $('#view [data-lockset]').click(); await tick();
  set($('#lk-new'), '12'); set($('#lk-new2'), '12');
  $('#sheet [data-lksave]').click(); await tick(30);
  assert.equal(lock.lockSet(), false, 'mã quá ngắn');
  set($('#lk-new'), '2468'); set($('#lk-new2'), '2468');
  $('#sheet [data-lksave]').click(); await tick(60);
  assert.equal(lock.lockSet(), true);
  assert.equal(await lock.checkPin('2468'), true);
  assert.equal(await lock.checkPin('1111'), false);
  const bk = await import('../js/backup.js');
  assert.ok(!JSON.stringify(bk.snapshot()).includes(localStorage.getItem('nongdan-khoa')));
});

test('màn khoá: sai mã không mở, đúng mã thì mở', async () => {
  lock.showLock(forgotLock); await tick();
  const d = $('#lock');
  assert.ok(d.open && text(d).includes('Sổ vườn đang khoá'));
  set($('#lock-pin'), '1111');
  d.querySelector('form').dispatchEvent(new env.w.Event('submit', { cancelable: true })); await tick(40);
  assert.ok(d.open); assert.match(text(d), /Sai mã/);
  set($('#lock-pin'), '2468');
  d.querySelector('form').dispatchEvent(new env.w.Event('submit', { cancelable: true })); await tick(40);
  assert.ok(!d.open);
});

test('quên mã: gõ XOA thì xoá sổ và bỏ khoá', async () => {
  lock.showLock(forgotLock); await tick();
  $('#lock-forgot').click(); await tick();
  $('#lock-wipe').click(); await tick();
  set($('#ask-word'), 'XOA');
  $('#ask [data-a="1"]').click(); await tick(200);
  assert.equal(S.plots.length, 0);
  assert.equal(lock.lockSet(), false);
  assert.ok(!$('#lock').open);
  await tick(100);
});
