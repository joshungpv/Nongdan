// Dùng thử 29/12/2026, tổ 5 nhà: chú Ba ghi "Phân NPK 16-16-8" theo bao, 4 nhà kia ghi "NPK 16-16-8" theo kg.
// Nhóm không gộp được giá của chú Ba mà không nói vì sao. Nay có gợi ý Gộp, đổi bao ra kg khi gửi cho nhóm.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go, set } = env;
after(() => env.close());
const team = await import('../js/team.js');
const URL_OK = 'https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec';
const summary = { ten: 'Tổ tiêu thôn 3', soNha: 5, itNhat: 3, gia: [{ mon: 'NPK 16-16-8', dvt: 'kg', loai: 'Phân bón', soNha: 4, thap: 15000, giua: 15750, cao: 16500, thang: '2026-11' }], anGia: 3, chi: [], anChi: 0, sau: [] };
const calls = [];
globalThis.fetch = async (url, opt = {}) => { calls.push(opt.body ? JSON.parse(opt.body) : null); return { json: async () => ({ ok: true, summary }) }; };

test('món khác tên, khác đơn vị: gợi ý gộp, gửi đi theo tên và đơn vị của nhóm', async () => {
  const d = new Date(); d.setDate(d.getDate() - 30);
  await store.save('items', { id: 'npk', name: 'Phân NPK 16-16-8', kind: 'phan', unit: 'bao' });
  await store.save('moves', { id: 'm1', itemId: 'npk', date: d.toISOString().slice(0, 10), qty: 4, price: 3160000, kind: 'buy' });
  await store.setSettings({ team: { url: URL_OK, code: 'totieu-thon3', alias: 'Chú Ba', memberId: 'ba1234567890abcd', consentAt: Date.now(), consentVer: 1, summary, summaryAt: Date.now() } });
  await go('#nhom');
  assert.match(text($('#view')), /Món nhà mình chưa so được/);
  assert.match(text($('#view')), /Giống "NPK 16-16-8" \(kg\) của nhóm/);
  $('#view [data-tmatch="npk"]').click(); await tick();
  set($('#tm-so'), '50'); await tick();
  assert.match(text($('#tm-pre')), /15\.800 đ\/kg/);
  $('#sheet [data-tmsave]').click(); await tick(40);
  assert.equal(S.items[0].name, 'Phân NPK 16-16-8', 'Kho giữ tên cũ');
  const r = team.buildPrices()[0];
  assert.deepEqual([r.mon, r.dvt, r.gia], ['NPK 16-16-8', 'kg', 15800]);
  await go('#nhom');
  assert.doesNotMatch(text($('#view')), /Món nhà mình chưa so được/);
  $('#view [data-send]').click(); await tick();
  $('#sheet [data-ok]').click(); await tick(60);
  const sent = calls.at(-1).parts.gia[0];
  assert.equal(sent.itemId, undefined, 'mã món trong máy không gửi đi');
  assert.equal(sent.mon, 'NPK 16-16-8');
  await tick(100);
});
