// Dùng thử 29/12/2026, sổ 5 vụ: Vụ tiêu 2025–2026 hết 30/04 mà tới tháng 12 vẫn chưa có vụ mới, không có lời nhắc nào.
// Nay Hôm nay và Thu hoạch & bán nhắc tạo vụ nối tiếp vụ cũ, giữ cách đặt tên của vụ cũ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go } = env;
after(() => env.close());
const { addDays, addMonths, today } = await import('../js/util.js');
const { seasonGap } = await import('../js/views/seasonNudge.js');

const t = today();
const lastTo = addDays(addMonths(t, -1), -1), lastFrom = addMonths(addDays(lastTo, 1), -12); // vụ cũ hết cuối tháng, trước hôm nay hơn 4 tuần
const y = d => d.slice(0, 4);
const nameOf = (f, e) => `Vụ tiêu ${y(f) === y(e) ? y(f) : y(f) + '–' + y(e)}`;

test('còn trong vụ thì không nhắc', async () => {
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  await store.save('seasons', { id: 'v1', name: nameOf(lastFrom, addDays(t, 30)), from: lastFrom, to: addDays(t, 30) });
  assert.equal(seasonGap(), null);
  await go('#hom-nay');
  assert.doesNotMatch(text($('#view')), /đã hết ngày/);
});

test('hết vụ: Hôm nay nhắc, bấm là mở hộp Vụ mới điền sẵn vụ nối tiếp', async () => {
  await store.save('seasons', { id: 'v1', name: nameOf(lastFrom, lastTo), from: lastFrom, to: lastTo });
  const g = seasonGap();
  assert.equal(g.next.from, addDays(lastTo, 1));
  assert.equal(g.next.to, addDays(addMonths(addDays(lastTo, 1), 12), -1));
  assert.equal(g.next.name, nameOf(g.next.from, g.next.to));
  await go('#nhat-ky'); await go('#hom-nay');
  assert.match(text($('#view')), /đã hết ngày/);
  $('#view [data-seasongap]').click(); await tick();
  assert.equal($('#v-from').value, g.next.from);
  assert.equal($('#v-name').value, g.next.name);
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(S.seasons.length, 2);
  assert.equal(seasonGap(), null, 'tạo xong thì thôi nhắc');
  assert.doesNotMatch(text($('#view')), /đã hết ngày/);
});

test('bỏ trống nhiều năm: gợi ý vụ chứa hôm nay; Thu hoạch & bán cũng nhắc', async () => {
  for (const s of [...S.seasons]) await store.remove('seasons', s.id);
  const oldTo = addMonths(lastTo, -24);
  await store.save('seasons', { id: 'v0', name: 'Vụ chính', from: addMonths(oldTo, -12), to: oldTo });
  const g = seasonGap();
  assert.ok(g.next.from <= t && t <= g.next.to, 'vụ gợi ý chứa hôm nay');
  await go('#thu-hoach');
  assert.match(text($('#view')), /Vụ chính đã hết ngày/);
  assert.ok($('#view [data-seasongap]'));
});
