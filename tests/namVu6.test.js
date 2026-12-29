// Dùng thử 29/12/2026, sổ 5 vụ: 29 ảnh không có trong file sao lưu, mở sổ ở máy mới thì ảnh mất mà không có lời nào.
// Nay Cài đặt, lúc tải file và lúc mở file ở máy mới đều nói rõ ảnh không mang theo.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { store, tick, $, text, go } = env;
after(() => env.close());
const db = await import('../js/db.js');
const fb = await import('../js/fileBackup.js');

test('Cài đặt và lúc tải file sao lưu nói số ảnh không kèm theo', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  for (const id of ['a1', 'a2']) await db.put('photos', { id, blob: new env.w.Blob(['x']), shiftId: 'c1' });
  await store.saveShift({ id: 'c1', date: '2025-02-05', type: 'thu', plotIds: ['p1'], materials: [], labor: [], other: 0, note: 'Hái đợt 2', photoIds: ['a1', 'a2'] });
  await store.save('posts', { id: 'p1:1:1', plotId: 'p1', row: 1, col: 1, status: 'benh', photoIds: ['a1'] });
  assert.deepEqual(fb.photoIds().sort(), ['a1', 'a2']);
  await go('#cai-dat');
  assert.match(text($('#view')), /Sổ có 2 ảnh chỉ nằm trên máy này/);
  await fb.downloadBackup(); await tick();
  assert.match(text($('#toast')), /không kèm 2 ảnh/);
});

test('mở sổ ở máy không có ảnh: báo số ảnh không mang theo, Nhật ký ghi rõ', async () => {
  assert.equal(await fb.missingPhotos(), 0);
  await db.del('photos', 'a2');
  assert.equal(await fb.missingPhotos(), 1);
  await fb.restoredToast(); await tick();
  assert.match(text($('#toast')), /Đã mở file sao lưu\. 1 ảnh không có trong file/);
  for (const id of ['a1']) await db.del('photos', id);
  await go('#nhat-ky');
  $('#f-month').value = '2025-02'; $('#f-month').dispatchEvent(new env.w.Event('change', { bubbles: true })); await tick(120);
  assert.match(text($('#view')), /Ảnh chỉ có ở máy đã chụp/);
  await tick(100);
});
