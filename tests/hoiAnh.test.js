// Chụp ảnh hỏi sâu bệnh (1.1.0): câu hỏi kèm lô, tuổi cây, thời tiết, lần phun cuối; gửi ảnh qua bảng chia sẻ;
// máy không gửi được ảnh thì chép câu hỏi; ảnh lưu vào nhật ký của lô; luôn ghi rõ chỉ là gợi ý.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, errors, shared } = env;
after(() => env.close());
const db = await import('../js/db.js');
const A = await import('../js/askPhoto.js');
const { today, addDays } = await import('../js/util.js');
const click = el => { assert.ok(el, 'có nút'); el.click(); };
const year = new Date().getFullYear();

test('câu hỏi có lô, tuổi cây, thời tiết, lần phun cuối và lời dặn chỉ là gợi ý', async () => {
  await store.save('plots', { id: 'l1', name: 'Lô tiêu 1', crop: 'tieu', trees: 600, year: String(year - 5) });
  await store.save('plots', { id: 'l2', name: 'Lô tiêu 2', crop: 'tieu', trees: 400 });
  await store.save('items', { id: 'th', name: 'Thuốc gốc đồng', kind: 'thuoc', unit: 'chai', min: '' });
  const sh = (id, date, type, plotIds, materials = []) => store.saveShift({ id, date, type, plotIds, weather: '', materials, labor: [], other: 0, otherNote: '', note: '', photoIds: [], recipeId: '', tanks: '' });
  await sh('p-old', addDays(today(), -40), 'phun', ['l1'], [{ itemId: 'th', qty: 2 }]);
  await sh('p-new', addDays(today(), -12), 'phun', ['l1'], [{ itemId: 'th', qty: 1.5 }]);
  await sh('p-l2', addDays(today(), -3), 'phun', ['l2']);
  await sh('b1', addDays(today(), -20), 'bon', []);
  const time = [-3, -2, -1].map(n => addDays(today(), n));
  await store.setSettings({ weather: { at: Date.now(), data: { daily: { time, weather_code: [61, 61, 1], temperature_2m_max: [31, 30, 32], temperature_2m_min: [22, 23, 21], precipitation_sum: [12, 8, 0] } } } });

  const p = A.buildPhotoPrompt({ plotId: 'l1', parts: ['la', 'goc'], seen: 'lá vàng từ dưới lên', since: 'Một, hai tuần', spread: 'Vài cây', n: 2 });
  assert.match(p, /Tôi là nông dân trồng tiêu\. Tôi gửi kèm 2 ảnh chụp lá, thân, gốc/);
  assert.match(p, /Lô tiêu 1: tiêu, 600 trụ, trồng năm \d{4} \(khoảng 5 năm tuổi\)/);
  assert.ok(p.includes('Điều tôi thấy: lá vàng từ dưới lên') && p.includes('Thấy từ: một, hai tuần') && p.includes('Số cây bị: vài cây'), p);
  assert.ok(p.includes('mưa 2 ngày, tổng 20 mm, nhiệt độ 21–32°C'), 'thời tiết 7 ngày:\n' + p);
  assert.ok(p.includes('(12 ngày trước): Thuốc gốc đồng 1,5 chai'), 'lần phun cuối của đúng lô, không lấy lô khác:\n' + p);
  assert.ok(p.includes('Lần bón phân gần nhất:') && p.includes('20 ngày trước'), 'ca bón cả vườn tính cho lô');
  assert.ok(p.includes('chưa phải chẩn đoán') && p.includes('hỏi cán bộ khuyến nông hoặc đại lý trước khi phun') && p.includes('chết nhanh, chết chậm, tuyến trùng'), 'dặn gợi ý và nhắc gốc rễ cho tiêu');
  const p2 = A.buildPhotoPrompt({ plotId: 'l2', parts: [], seen: '', n: 0 });
  assert.ok(p2.includes('(3 ngày trước)') && !p2.includes('Thuốc gốc đồng'), 'lô 2 chỉ lấy ca của lô 2');
  await store.setSettings({ weather: null });
  assert.ok(!A.buildPhotoPrompt({ plotId: 'l1', parts: [], n: 0 }).includes('Thời tiết:'), 'không có số liệu thì bỏ dòng thời tiết');
  await store.save('plots', { id: 'cf', name: 'Rẫy cà phê', crop: 'ca_phe', trees: 1000 });
  const p3 = A.buildPhotoPrompt({ plotId: 'cf', parts: ['trai'], n: 1 });
  assert.ok(p3.includes('trồng cà phê') && p3.includes('chưa ghi lần nào trong 4 tháng qua') && !p3.includes('tuyến trùng'), p3);
});

test('gửi ảnh: đúng chữ và đúng ảnh qua bảng chia sẻ, lưu vào nhật ký của lô', async () => {
  shared.data = shared.copied = null;
  const blob = new w.Blob(['jpg'], { type: 'image/jpeg' });
  A.openPhotoAsk({ plotIds: ['l1'], photos: [{ blob }, { blob }] }); await tick();
  const P = $('#panel');
  assert.ok(P.open && P.textContent.includes('chưa phải chẩn đoán') && P.textContent.includes('khuyến nông'), 'lời dặn ở đầu hộp');
  assert.equal(P.querySelector('[data-st="plotId"]').value, 'l1');
  assert.equal(P.querySelectorAll('[data-rmpic]').length, 2);
  const seen = P.querySelector('[data-st="seen"]'); seen.value = 'lá vàng, rụng sau mưa'; seen.dispatchEvent(new w.Event('input', { bubbles: true }));
  const text = P.querySelector('#ap-p').value;
  assert.ok(text.includes('lá vàng, rụng sau mưa') && text.includes('Tôi gửi kèm 2 ảnh'), 'câu hỏi cập nhật theo điều đã gõ');
  click(P.querySelector('[data-sendpic]')); await tick(60);
  assert.equal(shared.data.text, text);
  assert.equal(shared.data.files.length, 2);
  assert.equal(shared.data.files[0].name, 'anh-sau-benh-1.jpg');
  assert.equal(shared.copied, text, 'câu hỏi cũng được chép');
  const sh = S.shifts.find(s => s.note?.startsWith('Chụp ảnh hỏi sâu bệnh'));
  assert.ok(sh, 'có ca trong nhật ký');
  assert.deepEqual([sh.type, sh.date, sh.plotIds, sh.photoIds.length], ['khac', today(), ['l1'], 2]);
  assert.ok(sh.note.includes('lá: lá vàng, rụng sau mưa'), sh.note);
  const ph = await db.get('photos', sh.photoIds[0]);
  assert.equal(ph.shiftId, sh.id);
  // Bỏ một ảnh rồi gửi lại: cập nhật đúng ca đó, không thêm ca mới
  click(P.querySelector('[data-rmpic]')); await tick();
  click(P.querySelector('[data-sendpic]')); await tick(60);
  assert.equal(shared.data.files.length, 1);
  assert.equal(S.shifts.filter(s => s.note?.startsWith('Chụp ảnh hỏi sâu bệnh')).length, 1);
  assert.equal(S.shifts.find(s => s.id === sh.id).photoIds.length, 1);
  assert.equal(await db.get('photos', sh.photoIds[0]), undefined, 'ảnh đã bỏ bị xoá');
  assert.deepEqual(S.shifts.find(s => s.id === sh.id).photoIds, [sh.photoIds[1]], 'giữ ảnh còn lại');
});

test('máy không gửi được ảnh thì chỉ gửi chữ; không có bảng chia sẻ thì chép câu hỏi', async () => {
  const blob = new w.Blob(['jpg'], { type: 'image/jpeg' });
  shared.canFiles = false; shared.data = null;
  A.openPhotoAsk({ plotIds: ['l2'], photos: [{ blob }] }); await tick();
  click($('#panel [data-sendpic]')); await tick(60);
  assert.ok(shared.data && !shared.data.files && shared.data.text.includes('Lô tiêu 2'), 'chỉ gửi chữ');
  assert.match($('#toast')?.textContent || '', /dấu \+/);
  shared.canFiles = true; shared.hasShare = false; shared.data = null; shared.copied = null;
  click($('#panel [data-sendpic]')); await tick(60);
  assert.equal(shared.data, null);
  assert.ok(shared.copied?.includes('Lô tiêu 2'), 'đã chép câu hỏi');
  shared.hasShare = true;
  // Chưa có ảnh thì nhắc chụp
  A.openPhotoAsk({}); await tick();
  shared.data = null;
  click($('#panel [data-sendpic]')); await tick();
  assert.equal(shared.data, null);
  assert.match($('#toast').textContent, /ít nhất một ảnh/);
  // Chép và mở Claude
  shared.copied = null;
  click($('#panel [data-aip="claude"]')); await tick();
  assert.ok(shared.copied?.includes('Cách trả lời:'));
});

test('nút Chụp ảnh hỏi ở Hôm nay, Cẩm nang và hộp Hỏi', async () => {
  await go('#hom-nay');
  click($('#view [data-photoask]')); await tick();
  assert.match($('#panel h2').textContent, /Hỏi sâu bệnh qua ảnh/);
  await go('#cam-nang');
  click($('#view [data-photoask]')); await tick();
  assert.match($('#panel h2').textContent, /Hỏi sâu bệnh qua ảnh/);
  const { openAsk } = await import('../js/ask.js');
  openAsk({ crop: 'tieu', plotIds: ['l1'] }); await tick();
  click($('#panel [data-photoask]')); await tick();
  assert.match($('#panel h2').textContent, /Hỏi sâu bệnh qua ảnh/);
  assert.equal($('#panel [data-st="plotId"]').value, 'l1');
  assert.deepEqual(errors, []);
});
