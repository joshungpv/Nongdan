// Dùng thử 29/12/2026, tổ 5 nhà: không gửi được công thức pha, ghi chú sổ tay cho nhà khác; phải gõ lại vào
// "Hỏi trong nhóm", bài thành câu hỏi và giá thuốc bị xoá. Nay gửi được, nhà nhận dán vào là có công thức.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go, set, shared } = env;
after(() => env.close());
const rs = await import('../js/recipeShare.js');
const groups = await import('../js/groups.js');

test('gửi công thức: bỏ tên người, số điện thoại; tiền chỉ kèm khi chọn', async () => {
  await store.save('workers', { id: 'w1', name: 'Chị Năm', phone: '0905 123 456', rate: 300000 });
  await store.save('items', { id: 'i1', name: 'Thuốc trừ rệp sáp', kind: 'thuoc', unit: 'chai' });
  await store.save('items', { id: 'i2', name: 'Chất bám dính', kind: 'thuoc', unit: 'chai' });
  await store.save('moves', { id: 'm1', itemId: 'i1', date: '2026-11-20', qty: 6, price: 870000, kind: 'buy' });
  await store.save('recipes', { id: 'r1', name: 'Phun rệp sáp gốc', task: 'phun', unit: 'phuy 200 lít', lines: [{ itemId: 'i1', qty: 2 }, { itemId: 'i2', qty: 0.3 }], note: 'Chị Năm phun chiều mát, hỏi thêm 0905 123 456' });
  const r = S.recipes[0];
  const t = rs.recipeText(r);
  assert.match(t, /^Công thức "Phun rệp sáp gốc" \(phun thuốc\), cho mỗi phuy 200 lít:/);
  assert.match(t, /- Thuốc trừ rệp sáp: 2 chai\n- Chất bám dính: 0,3 chai/);
  assert.ok(!t.includes('Chị Năm') && !t.includes('0905'));
  assert.ok(!/đ mỗi/.test(t));
  assert.match(rs.recipeText(r, true), /Nhà em mua hết khoảng 290\.000 đ mỗi phuy 200 lít/);
  await go('#cong-thuc');
  $('#view [data-r]').click(); await tick();
  $('#sheet [data-rsend]').click(); await tick();
  $('#sheet [data-rsshare]').click(); await tick(20);
  assert.match(shared.data.text, /Phun rệp sáp gốc/);
});

test('nhà nhận dán tin: thành công thức, món chưa có thì thêm vào Kho', async () => {
  const t = 'Anh Tư gửi:\n' + rs.recipeText(S.recipes[0]);
  await store.remove('recipes', 'r1'); await store.remove('items', 'i2');
  await go('#cong-thuc');
  $('#view [data-paste]').click(); await tick();
  set($('#rp-text'), t); await tick();
  assert.match(text($('#rp-pre')), /1 món chưa có trong kho/);
  $('#sheet [data-rpsave]').click(); await tick(30);
  const r = S.recipes.find(x => x.name === 'Phun rệp sáp gốc');
  assert.ok(r && r.task === 'phun' && r.unit === 'phuy 200 lít');
  assert.equal(r.lines.length, 2);
  assert.equal(r.lines[0].itemId, 'i1', 'dùng món sẵn có trong kho');
  const bd = S.items.find(i => i.name === 'Chất bám dính');
  assert.ok(bd && bd.unit === 'chai' && bd.kind === 'thuoc');
  assert.equal(r.lines[1].qty, 0.3);
});

test('ghi chú sổ tay gửi và dán lại được', async () => {
  const n = { id: 'n1', date: '2026-12-01', crop: 'tieu', plotIds: [], title: 'Trị rệp sáp gốc tiêu mùa khô', summary: 'Phun 2 chai/phuy, tưới đẫm gốc.\nĐợt 2 sau 10 ngày.', url: 'https://example.com/bai', q: '' };
  const p = rs.parseNote(rs.noteText(n));
  assert.deepEqual(p, { title: 'Trị rệp sáp gốc tiêu mùa khô', crop: 'tieu', url: 'https://example.com/bai', summary: 'Phun 2 chai/phuy, tưới đẫm gốc.\nĐợt 2 sau 10 ngày.' });
});

test('Hỏi trong nhóm có chế độ chia sẻ kinh nghiệm', () => {
  const share = groups.buildPost({ mode: 'share', crop: 'tieu' }, 'Rệp sáp gốc em phun 2 chai một phuy');
  assert.match(share, /^Em chia sẻ với cả nhà/);
  assert.match(share, /một phuy\./);
  assert.ok(!share.includes('cho em hỏi') && !share.includes('phuy?'));
  assert.equal(groups.scrubNames('Chị Năm mua 145.000đ'), 'người làm mua 145.000đ');
});
