// Dùng thử 29/12/2026, tổ 5 nhà: file sao lưu mang đủ đường dẫn, mã nhóm và mã nhà. Cô Lan mở nhầm file anh Tư
// rồi bấm Gửi số liệu nhà mình: bảng tính nhóm ghi dưới tên "Vườn tiêu anh Tư", thay phần anh Tư đã gửi.
// Nay file không mang đường dẫn, mã nhóm; máy đang ở nhóm giữ nhóm của mình; máy mới vào lại bằng lời mời, dùng lại mã nhà cũ.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, go } = env;
after(() => env.close());
const bk = await import('../js/backup.js');
const team = await import('../js/team.js');
const URL_OK = 'https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec';
const calls = [];
globalThis.fetch = async (url, opt = {}) => { calls.push({ url: String(url), body: opt.body ? JSON.parse(opt.body) : null }); return { json: async () => ({ ok: true, summary: { ten: 'Tổ tiêu thôn 3', soNha: 5 } }) }; };
const teamTu = { url: URL_OK, code: 'totieu-thon3', alias: 'Vườn tiêu anh Tư', area: 'Thôn 3', memberId: 'tu1234567890abcd', consentAt: 1, consentVer: 1, groupName: 'Tổ tiêu thôn 3' };
const teamLan = { ...teamTu, alias: 'Cô Lan', memberId: 'lan1234567890abc' };

test('file sao lưu không có đường dẫn và mã nhóm', async () => {
  await store.setSettings({ gardenName: 'Vườn tiêu anh Tư', team: teamTu });
  await store.save('plots', { id: 'p1', name: 'Lô nhà', crop: 'tieu', trees: 600 });
  const snap = bk.snapshot(), json = JSON.stringify(snap);
  assert.ok(!json.includes('totieu-thon3') && !json.includes('script.google.com'));
  assert.equal(snap.settings.team, undefined);
  assert.deepEqual(snap.settings.teamRejoin, { memberId: 'tu1234567890abcd', alias: 'Vườn tiêu anh Tư', area: 'Thôn 3', groupName: 'Tổ tiêu thôn 3' });
});

test('máy đang ở nhóm mở file nhà khác (kể cả file kiểu cũ có mã nhóm): vẫn là nhà mình trong nhóm', async () => {
  const old = bk.snapshot(); old.settings.team = teamTu; // file từ bản cũ
  await store.setSettings({ gardenName: 'Vườn sầu riêng cô Lan', team: teamLan });
  await bk.restore(old);
  assert.equal(S.settings.gardenName, 'Vườn tiêu anh Tư');
  assert.equal(S.settings.team.memberId, 'lan1234567890abc');
  assert.equal(S.settings.teamRejoin, null);
});

test('máy mới mở file: chưa vào nhóm, Nhóm nhắc dán lời mời, vào lại dùng mã nhà cũ', async () => {
  const f = bk.snapshot();
  await store.setSettings({ team: null, teamRejoin: null });
  const fromTu = { ...f, settings: { ...f.settings, teamRejoin: { memberId: 'tu1234567890abcd', alias: 'Vườn tiêu anh Tư', area: 'Thôn 3', groupName: 'Tổ tiêu thôn 3' } } };
  await bk.restore(fromTu);
  assert.equal(team.team(), null, 'không tự vào nhóm');
  await go('#nhom');
  assert.match(text($('#view')), /Sổ này từng ở nhóm "Tổ tiêu thôn 3" với tên "Vườn tiêu anh Tư"/);
  $('#view [data-join]').click(); await tick();
  assert.equal($('#tj-alias').value, 'Vườn tiêu anh Tư');
  await team.joinTeam({ url: URL_OK, code: 'totieu-thon3', alias: 'Vườn tiêu anh Tư', area: 'Thôn 3', agree: true });
  assert.equal(team.team().memberId, 'tu1234567890abcd');
  assert.equal(S.settings.teamRejoin, null);
  await tick(150); // màn Nhóm vẽ lại xong trước khi đóng
});
