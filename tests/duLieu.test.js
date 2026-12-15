// Dữ liệu cá nhân trước bản 1.0.0: trang Dữ liệu của bạn, vị trí vườn làm tròn và xoá được,
// chế độ nhóm cần ô Tôi đồng ý không đánh sẵn và bảng tính nhóm ghi lúc đồng ý.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, text, view, go } = env;
after(() => env.close());

const URL_OK = 'https://script.google.com/macros/s/AKfycbx1234567890abcdef/exec';
const calls = [];
globalThis.fetch = async (url, opt = {}) => {
  calls.push({ url: String(url), body: opt.body ? JSON.parse(opt.body) : null });
  if (String(url).includes('open-meteo')) return { ok: true, json: async () => ({ current: {}, daily: { time: [] } }) };
  return { json: async () => ({ ok: true, summary: { ten: 'Tổ thử', soNha: 1 } }) };
};

test('trang Dữ liệu của bạn nói dữ liệu đi đâu và cách xoá', async () => {
  await go('#du-lieu');
  const v = view();
  assert.ok(v.includes('Nói ngắn gọn') && v.includes('Dữ liệu nằm ở đâu'));
  for (const x of ['Google Sheets của chính bạn', 'Open-Meteo', 'khoảng 1 km', 'trưởng nhóm', 'kiểu chữ', 'Xoá vị trí', 'Rời nhóm', 'người làm thuê'])
    assert.ok(v.includes(x), `có "${x}"`);
  assert.ok(!v.includes('không thu thập thông tin của ai'));
  assert.ok(v.includes('Chưa nối') && v.includes('Chưa vào nhóm') && v.includes('Chưa lưu'));
  assert.equal($$('#side a[href="#du-lieu"]').length, 1, 'có trong danh sách mục');
});

test('vị trí vườn làm tròn còn khoảng 1 km khi lưu, khi mở app và khi gửi Open-Meteo', async () => {
  await store.setSettings({ lat: 12.687654, lon: 108.045678, place: 'Vị trí của máy' });
  assert.deepEqual([S.settings.lat, S.settings.lon], [12.69, 108.05]);
  // Vị trí lưu từ bản cũ (4 số lẻ) được làm tròn lúc mở app
  const db = await import('../js/db.js');
  await db.put('meta', { ...S.settings, lat: 12.6876, lon: 108.0457 });
  await store.load();
  assert.deepEqual([S.settings.lat, S.settings.lon], [12.69, 108.05]);
  const W = await import('../js/weather.js');
  S.settings.lat = 12.6876; // nếu còn sót số lẻ thì vẫn chỉ gửi bản làm tròn
  await W.refresh();
  const u = calls.at(-1).url;
  assert.ok(u.includes('latitude=12.69&longitude=108.05'), u);
});

test('màn Thời tiết ghi rõ vị trí để làm gì và có nút Xoá vị trí', async () => {
  await store.setSettings({ lat: 12.69, lon: 108.05, place: 'Vị trí của máy' });
  await go('#thoi-tiet');
  assert.ok(view().includes('chỉ dùng để lấy thời tiết') && view().includes('khoảng 1 km'));
  $('#view [data-clearloc]').click(); await tick(10);
  $('#ask [data-a="1"]').click(); await tick(50);
  assert.deepEqual([S.settings.lat, S.settings.lon, S.settings.place, S.settings.weather], [null, null, '', null]);
  assert.equal($$('#view [data-clearloc]').length, 0);
});

test('nhà vào nhóm từ bản cũ phải đồng ý trước khi gửi', async () => {
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  await store.setSettings({ sample: false, team: { url: URL_OK, code: 'caphe2026', alias: 'Nhà cô Ba', area: '', memberId: 'abc12345def', joinedAt: 1, summaryAt: Date.now(), summary: { ten: 'Tổ thử', soNha: 1 } } });
  await go('#nhom');
  $('#view [data-send]').click(); await tick(10);
  const b = $('#sheet .sh-body');
  const ok = b.querySelector('#tc-ok');
  assert.ok(ok && !ok.checked, 'hỏi đồng ý, ô không đánh sẵn');
  const n = calls.length;
  b.querySelector('[data-ok]').click(); await tick(50);
  assert.equal(calls.length, n, 'chưa đồng ý thì không gửi');
  assert.ok(text($('#toast')).includes('Tôi đồng ý'));
  ok.checked = true;
  b.querySelector('[data-ok]').click(); await tick(100);
  assert.equal(calls.length, n + 1);
  assert.equal(calls.at(-1).body.member.consent.ver, 1);
  assert.ok(S.settings.team.consentAt > 0);
  // Lần sau không hỏi lại
  $('#view [data-send]').click(); await tick(10);
  assert.equal($('#sheet .sh-body #tc-ok'), null);
  const team = await import('../js/team.js');
  await store.setSettings({ team: { ...S.settings.team, consentAt: 0 } });
  await assert.rejects(team.sendAlert({ crop: 'ca_phe', problem: 'Rệp', level: 'Vừa' }), /Tôi đồng ý/);
  await go('#hom-nay'); await tick(50);
});

// ---------- Apps Script của nhóm ----------
const GS = fs.readFileSync(new URL('../apps-script/Nhom.gs', import.meta.url), 'utf8')
  .replace("const MA_NHOM = 'doi-ma-nhom-truoc-khi-dung';", "const MA_NHOM = 'caphe2026';");

// Một bảng tính Google giả, chạy đúng tệp Nhom.gs
function fakeGroup() {
  const tabs = {};
  const tab = () => {
    const grid = [];
    const sh = {
      getLastRow: () => grid.length,
      getLastColumn: () => Math.max(0, ...grid.map(r => r.length)),
      setFrozenRows() {},
      deleteRow(i) { grid.splice(i - 1, 1); },
      getRange(r, c, nr = 1, nc = 1) {
        const rg = {
          setNumberFormat: () => rg,
          setValues(v) { v.forEach((row, i) => { grid[r - 1 + i] = grid[r - 1 + i] || []; row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = x; }); }); return rg; },
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (grid[r - 1 + i] || [])[c - 1 + j] ?? '')),
        };
        return rg;
      },
      rows: () => grid,
    };
    return sh;
  };
  const ss = { getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = tab()) };
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    Utilities: { formatDate: d => d.toISOString().slice(0, 10) },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    JSON, String, Object, Date, Math, isNaN, isFinite,
  };
  const api = vm.runInNewContext(GS + '\n;({ doPost })', ctx);
  const post = o => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(o) } }).s);
  return { post, tabs };
}

test('bảng tính nhóm không nhận số liệu khi chưa đồng ý, ghi lúc đồng ý vào trang Thành viên', () => {
  const g = fakeGroup();
  const member = { id: 'abc12345def', name: 'Nhà cô Ba', area: 'Thôn 3', crops: ['Cà phê'] };
  const parts = { gia: [{ mon: 'Kali', loai: 'Phân bón', dvt: 'kg', gia: 15000, thang: '2026-12' }] };
  const no = g.post({ code: 'caphe2026', action: 'send', member, parts });
  assert.equal(no.ok, false);
  assert.match(no.error, /Tôi đồng ý/);
  assert.equal(g.tabs['Giá vật tư'], undefined, 'không ghi gì');
  const at = '2026-12-15T14:20:00.000Z';
  const yes = g.post({ code: 'caphe2026', action: 'send', member: { ...member, consent: { at, ver: 1 } }, parts });
  assert.equal(yes.ok, true, yes.error);
  const tv = g.tabs['Thành viên'].rows();
  assert.deepEqual(tv[0], ['ma', 'ten', 'khuvuc', 'caytrong', 'lanGui', 'dongY', 'banDongY']);
  assert.equal(tv[1][5], at);
  assert.equal(tv[1][6], '1');
  // Rời nhóm không cần đồng ý, xoá mọi dòng của nhà đó
  assert.equal(g.post({ code: 'caphe2026', action: 'leave', member }).ok, true);
  assert.equal(g.tabs['Thành viên'].rows().length, 1);
  assert.equal(g.tabs['Giá vật tư'].rows().length, 1);
});

test('bảng tính nhóm lập từ bản cũ tự thêm cột đồng ý', () => {
  const g = fakeGroup();
  const first = { id: 'old12345', name: 'Nhà cũ', consent: { at: '2026-12-15T00:00:00Z', ver: 1 } };
  g.post({ code: 'caphe2026', action: 'send', member: first, parts: {} });
  // Đưa trang Thành viên về kiểu cũ: tiêu đề 5 cột
  const grid = g.tabs['Thành viên'].rows();
  grid[0] = ['ma', 'ten', 'khuvuc', 'caytrong', 'lanGui'];
  grid[1] = grid[1].slice(0, 5);
  const next = { id: 'new12345', name: 'Nhà mới', consent: { at: '2026-12-15T01:00:00Z', ver: 1 } };
  assert.equal(g.post({ code: 'caphe2026', action: 'send', member: next, parts: {} }).ok, true);
  assert.deepEqual(g.tabs['Thành viên'].rows()[0], ['ma', 'ten', 'khuvuc', 'caytrong', 'lanGui', 'dongY', 'banDongY']);
});
