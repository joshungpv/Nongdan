// Chế độ nhóm: đọc lời mời, phần gửi đi không lộ tên riêng, bảng tính nhóm chỉ trả số gộp
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, text, view, go, set } = env;
after(() => env.close());

const URL_OK = 'https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec';
const team = await import('../js/team.js');

// Bảng tính nhóm giả: nhận gì thì ghi lại, trả về số gộp đơn giản
const calls = [];
const summary = { ten: 'Tổ hợp tác Ea Tiêu', soNha: 4, khuvuc: { 'Thôn 3': 2 }, itNhat: 3, gia: [{ mon: 'NPK 16-16-8', dvt: 'kg', loai: 'Phân bón', soNha: 3, thap: 16000, giua: 17000, cao: 19000, thang: '2026-11' }], anGia: 2, chi: [{ cay: 'Cà phê', soNha: 3, phan: 40000, thuoc: 10000, vattu: 2000, cong: 30000, khac: 1000, tong: 83000, thap: 60000, cao: 110000 }], anChi: 1, sau: [{ ngay: '2026-12-10', cay: 'Cà phê', vande: 'Rệp', muc: 'Nặng', khuvuc: 'Thôn 3', ghichu: 'rệp sáp ở gốc' }] };
globalThis.fetch = async (url, opt = {}) => {
  calls.push({ url: String(url), method: opt.method || 'GET', body: opt.body ? JSON.parse(opt.body) : null });
  return { json: async () => ({ ok: true, summary }) };
};
const last = () => calls.at(-1);

test('đọc lời mời dán từ Zalo và chỉ nhận đường dẫn Apps Script', () => {
  const t = { groupName: 'Tổ Ea Tiêu', url: URL_OK, code: 'caphe2026' };
  const p = team.parseInvite('Chú ơi\n' + team.inviteText(t));
  assert.equal(p.url, URL_OK);
  assert.equal(p.code, 'caphe2026');
  assert.equal(p.name, 'Tổ Ea Tiêu');
  assert.equal(team.cleanUrl(URL_OK), URL_OK);
  assert.equal(team.cleanUrl('https://evil.example.com/macros/s/AKfycbx1234567890/exec'), '');
  assert.equal(team.cleanUrl('http://script.google.com/macros/s/AKfycbx1234567890/exec'), '');
});

test('vào nhóm bằng lời mời, xem số liệu nhóm', async () => {
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  await store.setSettings({ sample: false });
  await go('#nhom');
  assert.ok(view().includes('Vào nhóm'));
  $('#view [data-join]').click(); await tick(10);
  const b = $('#sheet .sh-body');
  set(b.querySelector('#tj-paste'), team.inviteText({ groupName: 'Tổ Ea Tiêu', url: URL_OK, code: 'caphe2026' }));
  set(b.querySelector('#tj-alias'), 'Nhà chú Sáu');
  set(b.querySelector('#tj-area'), 'Thôn 3');
  const ok = b.querySelector('#tc-ok');
  assert.equal(ok.checked, false, 'ô Tôi đồng ý không đánh sẵn');
  assert.ok(text(b).includes('máy chủ của Google ở nước ngoài') && text(b).includes('Rời nhóm'));
  const n = calls.length;
  b.querySelector('[data-ok]').click(); await tick(50);
  assert.equal(calls.length, n, 'chưa đồng ý thì không vào nhóm');
  assert.equal(S.settings.team, null);
  ok.checked = true;
  b.querySelector('[data-ok]').click(); await tick(100);
  assert.ok(S.settings.team.consentAt > 0 && S.settings.team.consentVer === team.CONSENT_VER);
  assert.ok(last().url.startsWith(URL_OK + '?code=caphe2026'), 'kiểm mã bằng cách xin số liệu gộp');
  assert.equal(S.settings.team.alias, 'Nhà chú Sáu');
  assert.match(S.settings.team.memberId, /^[a-z0-9]{8,40}$/);
  const v = view();
  assert.ok(v.includes('Tổ hợp tác Ea Tiêu') && v.includes('4 nhà'));
  assert.ok(v.includes('NPK 16-16-8') && v.includes('17.000'));
  assert.ok(v.includes('Rệp trên cà phê'));
  assert.ok(v.includes('Còn 2 món chưa đủ 3 nhà'));
});

test('gửi số liệu: xem trước đúng những gì gửi, không có tên riêng', async () => {
  const before = calls.length;
  $('#view [data-send]').click(); await tick(10);
  const b = $('#sheet .sh-body');
  assert.ok(b.querySelectorAll('table.tbl tr').length > 2, 'có bảng xem trước');
  b.querySelector('[data-ok]').click(); await tick(100);
  assert.equal(calls.length, before + 1);
  const body = last().body;
  assert.equal(last().method, 'POST');
  assert.equal(body.action, 'send');
  assert.equal(body.code, 'caphe2026');
  assert.equal(body.member.name, 'Nhà chú Sáu');
  assert.equal(body.member.consent.ver, team.CONSENT_VER);
  assert.ok(!isNaN(Date.parse(body.member.consent.at)), 'gửi kèm lúc đồng ý');
  const json = JSON.stringify(body);
  for (const x of [...S.plots, ...S.workers, ...S.dealers]) assert.ok(!json.includes(x.name), `không lộ tên "${x.name}"`);
  assert.ok(body.parts.gia.length > 0 || body.parts.chi.length > 0);
  for (const r of body.parts.chi) assert.ok(r.socay > 0 && r.tong === r.phan + r.thuoc + r.vattu + r.cong + r.khac);
  assert.ok(S.settings.team.lastSent > 0);
});

test('chi phí theo cây chia đúng tổng các ca làm trong 12 tháng', () => {
  const rows = team.buildCosts();
  const { tu, den } = rows[0];
  const total = S.shifts.filter(s => s.date >= tu && s.date <= den).reduce((a, s) => a + store.shiftTotal(s), 0);
  const sent = rows.reduce((a, r) => a + r.tong, 0);
  assert.ok(Math.abs(total - sent) <= rows.length * 5, `cộng lại ${sent} gần bằng ${total}`);
});

test('báo sâu bệnh bỏ tên lô và số điện thoại', async () => {
  $('#view [data-alert]').click(); await tick(10);
  const b = $('#sheet .sh-body');
  b.querySelector('[data-prob="Rệp"]').click(); await tick(5);
  const lot = S.plots[0].name;
  set(b.querySelector('#ta-note'), `rệp sáp nhiều ở ${lot}, gọi 0905123456`);
  assert.ok(text(b.querySelector('#ta-pre')).includes('Không kèm tên nhà'));
  b.querySelector('[data-ok]').click(); await tick(100);
  const a = last().body.alert;
  assert.equal(last().body.action, 'alert');
  assert.equal(a.vande, 'Rệp');
  assert.ok(!a.ghichu.includes(lot) && !a.ghichu.includes('0905123456'), a.ghichu);
});

test('vườn mẫu không gửi cho nhóm', async () => {
  const before = calls.length;
  await store.setSettings({ sample: true });
  $('#view [data-send]').click(); await tick(10);
  assert.ok(text($('#toast')).includes('vườn mẫu'));
  assert.equal(calls.length, before);
  await store.setSettings({ sample: false });
});

test('rời nhóm xin xoá dòng của nhà mình rồi quên nhóm', async () => {
  $('#view [data-leave]').click(); await tick(10);
  $('#ask [data-a="1"]').click(); await tick(100);
  assert.equal(last().body.action, 'leave');
  assert.equal(S.settings.team, null);
  assert.ok(view().includes('Tự lập nhóm mới'));
  assert.equal($$('#view [data-send]').length, 0);
});

// ---------- Apps Script của nhóm ----------
const gs = fs.readFileSync(new URL('../apps-script/Nhom.gs', import.meta.url), 'utf8');
const { tongHop } = vm.runInNewContext(gs + '\n;({ tongHop })', {});

test('bảng tính nhóm chỉ hiện giá khi đủ 3 nhà, mỗi nhà lấy lần mua gần nhất', () => {
  const tv = ['a1', 'b2', 'c3', 'd4'].map(ma => ({ ma, khuvuc: 'Thôn 3' }));
  const gia = [
    { ma: 'a1', mon: 'NPK 16-16-8', dvt: 'kg', gia: 20000, thang: '2026-06' },
    { ma: 'a1', mon: 'npk 16-16-8 ', dvt: 'kg', gia: 16000, thang: '2026-11' },
    { ma: 'b2', mon: 'NPK 16-16-8', dvt: 'kg', gia: 17000, thang: '2026-10' },
    { ma: 'c3', mon: 'NPK 16-16-8', dvt: 'kg', gia: 19000, thang: '2026-09' },
    { ma: 'a1', mon: 'Kali', dvt: 'kg', gia: 14000, thang: '2026-10' },
    { ma: 'b2', mon: 'Kali', dvt: 'kg', gia: 15000, thang: '2026-10' }
  ];
  const s = tongHop({ tv, gia, chi: [], sau: [] }, '2026-12-14');
  assert.equal(s.soNha, 4);
  assert.equal(s.gia.length, 1);
  assert.deepEqual([s.gia[0].thap, s.gia[0].giua, s.gia[0].cao, s.gia[0].soNha], [16000, 17000, 19000, 3]);
  assert.equal(s.anGia, 1, 'Kali chỉ 2 nhà nên ẩn');
  assert.equal(s.khuvuc['Thôn 3'], 4);
});

test('bảng tính nhóm tính chi phí mỗi cây và bỏ tên nhà khỏi báo sâu bệnh', () => {
  const chi = [
    { ma: 'a1', cay: 'Cà phê', socay: 1000, phan: 40000000, thuoc: 10000000, vattu: 0, cong: 30000000, khac: 0, tong: 80000000 },
    { ma: 'b2', cay: 'Cà phê', socay: 500, phan: 25000000, thuoc: 5000000, vattu: 0, cong: 15000000, khac: 0, tong: 45000000 },
    { ma: 'c3', cay: 'Cà phê', socay: 2000, phan: 70000000, thuoc: 20000000, vattu: 0, cong: 60000000, khac: 0, tong: 150000000 },
    { ma: 'a1', cay: 'Tiêu', socay: 800, tong: 50000000 }
  ];
  const sau = [
    { ma: 'a1', nha: 'Nhà chú Sáu', ngay: '2026-12-10', cay: 'Cà phê', vande: 'Rệp', muc: 'Nặng' },
    { ma: 'b2', nha: 'Nhà cô Ba', ngay: '2026-10-01', cay: 'Tiêu', vande: 'Thối rễ', muc: 'Vừa' }
  ];
  const s = tongHop({ tv: [], gia: [], chi, sau }, '2026-12-14');
  assert.equal(s.chi.length, 1);
  assert.equal(s.chi[0].tong, Math.round((80000 + 90000 + 75000) / 3));
  assert.equal(s.anChi, 1);
  assert.equal(s.sau.length, 1, 'chỉ báo trong 30 ngày');
  assert.ok(!('nha' in s.sau[0]) && !('ma' in s.sau[0]));
});
