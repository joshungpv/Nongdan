// Đồng bộ Google Sheets không phải sửa mã: Apps Script nhận mã của máy đầu tiên,
// app tự tạo mã, ghi link mở nhanh, máy mới bấm link là lấy được dữ liệu về.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { setup } from './env.js';

const URL_OK = 'https://script.google.com/macros/s/AKfycbxSAOLUU1234567890/exec';
const CODE = fs.readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8');

// Một bảng tính Google giả, chạy đúng tệp Code.gs
function fakeSheet(code = CODE) {
  const props = {}, tabs = {};
  const tab = name => {
    let grid = [];
    const sh = {
      name, hidden: false,
      clear() { grid = []; }, clearContents() { grid = []; },
      getLastRow: () => grid.length,
      getRange(r, c, nr = 1, nc = 1) {
        const rg = {
          setNumberFormat: () => rg,
          setValues(v) { v.forEach((row, i) => { grid[r - 1 + i] = grid[r - 1 + i] || []; row.forEach((x, j) => { grid[r - 1 + i][c - 1 + j] = x; }); }); return rg; },
          getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (grid[r - 1 + i] || [])[c - 1 + j] ?? '')),
          getValue: () => (grid[r - 1] || [])[c - 1] ?? '',
        };
        return rg;
      },
      hideSheet() { sh.hidden = true; }, setFrozenRows() {}, setColumnWidth() {},
      rows: () => grid,
    };
    return sh;
  };
  const ss = { getSheetByName: n => tabs[n] || null, insertSheet: n => (tabs[n] = tab(n)) };
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ScriptApp: { getService: () => ({ getUrl: () => URL_OK }) },
    ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    JSON, String, Object, Date, encodeURIComponent,
  };
  const api = vm.runInNewContext(code + '\n;({ doGet, doPost })', ctx);
  const get = p => JSON.parse(api.doGet({ parameter: p }).s);
  const post = o => JSON.parse(api.doPost({ postData: { contents: JSON.stringify(o) } }).s);
  return { get, post, props, tabs };
}

test('Apps Script: máy đầu tiên giữ mã, máy khác sai mã thì không đọc được', () => {
  const g = fakeSheet();
  assert.equal(g.get({ key: 'ngan' }).ok, false, 'mã quá ngắn không được nhận');
  const key = 'abcdefghjkmnpqrstuvwxyz2';
  const h = g.get({ key, hello: '1', app: 'https://joshungpv.github.io/Nongdan/' });
  assert.deepEqual([h.ok, h.hello, h.hasBackup], [true, 2, false]);
  assert.equal(g.props.MA_KET_NOI, key);
  const k = g.tabs['Kết nối Nongdan'].rows();
  assert.equal(k[1][1], URL_OK);
  assert.equal(k[2][1], key);
  assert.equal(k[3][1], `https://joshungpv.github.io/Nongdan/#ket-noi?u=${encodeURIComponent(URL_OK)}&k=${key}`);
  const wrong = g.get({ key: 'mot-ma-khac-hoan-toan', hello: '1' });
  assert.equal(wrong.ok, false);
  assert.match(wrong.error, /Sai mã bí mật.*Kết nối Nongdan/);
  assert.equal(g.post({ key: 'mot-ma-khac-hoan-toan', app: 'nongdan', stores: {} }).ok, false, 'sai mã thì không ghi đè');
  assert.equal(g.post({ key, app: 'nongdan', at: 'x', stores: { plots: [{ id: 'a', name: '=Lô A' }] } }).ok, true);
  assert.equal(g.tabs['Lô'].rows()[1][1], "'=Lô A", 'chữ bắt đầu bằng = không thành công thức');
  assert.equal(g.get({ key, hello: '1' }).hasBackup, true);
  assert.equal(g.get({ key }).data.stores.plots[0].name, '=Lô A');
  assert.equal(g.get({ key, app: 'javascript:alert(1)' }).ok, true);
  assert.ok(g.tabs['Kết nối Nongdan'].rows()[3][1].startsWith('https://joshungpv.github.io/'), 'link lạ không ghi đè link cũ');
});

test('Apps Script: người cài bản cũ đã tự đặt mã vẫn dùng được mã đó', () => {
  const g = fakeSheet(CODE.replace("const MA_BI_MAT = '';", "const MA_BI_MAT = 'ma-cu-cua-chu-sau';"));
  assert.equal(g.get({ key: 'abcdefghjkmnpqrstuvwxyz2', hello: '1' }).ok, false);
  assert.equal(g.get({ key: 'ma-cu-cua-chu-sau', hello: '1' }).ok, true);
  assert.equal(g.props.MA_KET_NOI, undefined, 'không lưu mã mới khi đã có mã tự đặt');
});

const env = await setup();
const { S, store, tick, $, text, shared } = env;
after(() => env.close());

let sheetApi = fakeSheet();
const calls = [];
globalThis.fetch = async (url, opt = {}) => {
  url = String(url);
  calls.push({ url, method: opt.method || 'GET' });
  if (url.endsWith('apps-script/Code.gs')) return { ok: true, text: async () => CODE };
  const u = new URL(url);
  if (u.origin + u.pathname !== URL_OK) throw new Error('không được gửi tới ' + u.host);
  const j = opt.method === 'POST' ? sheetApi.post(JSON.parse(opt.body)) : sheetApi.get(Object.fromEntries(u.searchParams));
  return { json: async () => j };
};
const toastText = () => text($('#toast'));
const body = () => $('#sheet .sh-body');
const yes = async () => { assert.ok($('#ask').open, 'có hỏi lại'); $('#ask [data-a="1"]').click(); await tick(150); };

test('cài mới: chép mã, dán đường dẫn, bấm Kết nối là dữ liệu lên Sheets, mã tự tạo', async () => {
  await store.save('plots', { name: 'Lô nhà', crop: 'tieu', trees: 500 });
  await tick();
  const { openSync } = await import('../js/views/sync.js');
  openSync(); await tick(30);
  const b = body();
  assert.ok(text(b).includes('không phải sửa mã'));
  assert.ok(!text(b).includes('MA_BI_MAT'), 'không còn bước sửa dòng mã');
  b.querySelector('[data-code]').click(); await tick(30);
  assert.equal(shared.copied, CODE, 'chép đúng mã Apps Script');
  b.querySelector('#syUrl').value = 'https://evil.example.com/macros/s/AKfycbx1234567890/exec';
  b.querySelector('[data-connect]').click(); await tick(30);
  assert.match(toastText(), /script\.google\.com/);
  assert.equal(S.settings.sheetUrl || '', '', 'đường dẫn lạ không được lưu');
  b.querySelector('#syUrl').value = ' ' + URL_OK + ' ';
  b.querySelector('[data-connect]').click(); await tick(200);
  assert.equal(S.settings.sheetUrl, URL_OK);
  assert.match(S.settings.sheetKey, /^[a-z2-9]{24}$/);
  assert.equal(sheetApi.props.MA_KET_NOI, S.settings.sheetKey);
  assert.ok(calls.some(c => c.method === 'POST'), 'đưa dữ liệu lên ngay');
  assert.equal(sheetApi.get({ key: S.settings.sheetKey }).data.stores.plots[0].name, 'Lô nhà');
  assert.ok(sheetApi.tabs['Kết nối Nongdan'].rows()[3][1].startsWith('https://example.test/Nongdan/#ket-noi?'));
  assert.match(toastText(), /Đã kết nối/);
});

test('máy mới: bấm link trong tab Kết nối Nongdan, hỏi lại, lấy dữ liệu về', async () => {
  const link = sheetApi.tabs['Kết nối Nongdan'].rows()[3][1];
  const { openSync } = await import('../js/views/sync.js');
  openSync(); await tick(30);
  body().querySelector('[data-link]').click(); await tick(10);
  assert.equal(shared.copied, link, 'nút Chép link cho máy mới chép đúng link trong bảng tính');
  // Giả làm máy mới: không có dữ liệu, chưa nối bảng tính
  const dbm = await import('../js/db.js');
  for (const s of store.DATA) await dbm.clear(s);
  await store.load(); await store.setSettings({ sheetUrl: '', sheetKey: '', lastBackup: 0 });
  store.emit();
  env.w.location.hash = link.slice(link.indexOf('#'));
  env.w.dispatchEvent(new env.w.HashChangeEvent('hashchange')); await tick(30);
  assert.ok(!env.w.location.hash.includes('k='), 'mã không nằm lại trên thanh địa chỉ');
  assert.match(text($('#ask')), /Chỉ bấm Nối khi link lấy từ bảng tính của chính bà con/);
  await yes();
  assert.match(text($('#ask')), /có sẵn bản sao lưu/);
  await yes(); await tick(100);
  assert.equal(S.plots[0]?.name, 'Lô nhà', 'dữ liệu về lại máy mới');
  assert.equal(S.settings.sheetUrl, URL_OK);
});

test('link sai mã, link lạ và bảng tính chạy mã cũ đều báo rõ, không lưu gì', async () => {
  const { openLink, openSync } = await import('../js/views/sync.js');
  const key = S.settings.sheetKey;
  await openLink('#ket-noi?u=https%3A%2F%2Fevil.example.com%2Fexec&k=abcdefghjk');
  assert.match(toastText(), /Link kết nối không đúng/);
  await store.setSettings({ sheetUrl: '', sheetKey: '' });
  const p = openLink(`#ket-noi?u=${encodeURIComponent(URL_OK)}&k=mot-ma-khac-hoan-toan`); await tick(20);
  await yes(); await p;
  assert.match(toastText(), /Sai mã bí mật/);
  assert.equal(S.settings.sheetUrl, '', 'sai mã thì chưa lưu đường dẫn');
  // Bảng tính chưa dán mã mới: mã mặc định của bản cũ trả "Sai mã bí mật"
  sheetApi = fakeSheet(CODE.replace(/function kiemMa\(key, app\) \{/, "function kiemMa(key, app) { return 'Sai mã bí mật';"));
  openSync('restore'); await tick(30);
  body().querySelector('#syUrl').value = URL_OK;
  body().querySelector('#syKey').value = key;
  body().querySelector('[data-connect]').click(); await tick(100);
  assert.match(toastText(), /mã Apps Script cũ/);
  assert.equal(S.settings.sheetUrl, '');
});
