// Phiên bản dữ liệu: file sao lưu cũ và dữ liệu cũ trên máy phải mở được ở bản app mới.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, text, view, go, fire, fixture, errors } = env;
after(() => env.close());
const { SCHEMA, upgrade, versionOf } = await import('../js/migrate.js');
const db = await import('../js/db.js');
const bk = await import('../js/backup.js');

const old = () => JSON.parse(fixture('sao-luu-ban-1.json').toString('utf8'));

test('nâng file bản 1: đủ bảng, đủ danh sách, không sửa file gốc', () => {
  const o = old();
  assert.equal(versionOf(o), 1);
  assert.equal(o.stores.dealers, undefined);
  const up = upgrade(o, store.DATA);
  assert.equal(up.version, SCHEMA);
  assert.equal(up.from, 1);
  for (const s of store.DATA) assert.ok(Array.isArray(up.stores[s]), `có bảng ${s}`);
  assert.deepEqual(up.stores.dealers, []);
  assert.ok(up.stores.shifts.every(s => Array.isArray(s.photoIds) && Array.isArray(s.plotIds)), 'ca làm có danh sách ảnh và lô');
  assert.ok(up.stores.items.every(i => Array.isArray(i.photoIds)), 'vật tư có danh sách ảnh');
  assert.equal(o.stores.shifts[0].plotIds, undefined, 'file gốc giữ nguyên');
  assert.deepEqual(upgrade(up, store.DATA).stores, up.stores, 'chạy lại không đổi gì');
});

test('file từ bản app mới hơn thì báo, không xoá gì', async () => {
  assert.throws(() => upgrade({ version: SCHEMA + 1, stores: {} }, store.DATA), /bản Nongdan mới hơn/);
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  const plots = S.plots.length;
  await assert.rejects(bk.restore({ app: 'nongdan', version: SCHEMA + 1, stores: { plots: [] } }), /bản Nongdan mới hơn/);
  assert.equal(S.plots.length, plots, 'dữ liệu trên máy còn nguyên');
});

test('bản sao lưu mới ghi số phiên bản', () => {
  assert.equal(bk.snapshot().version, SCHEMA);
});

test('mở file sao lưu bản 1 từ màn chào, mọi màn đều chạy', async () => {
  for (const s of store.DATA) await db.clear(s);
  await store.load(); store.emit(); await go('hom-nay');
  assert.ok(view().includes('Mở file sao lưu'));
  const o = old(), json = JSON.stringify(o);
  const inp = $('#welcomeFile');
  const f = new env.w.File([json], 'nongdan-cu.json', { type: 'application/json' });
  if (!f.text) f.text = async () => json;
  Object.defineProperty(inp, 'files', { value: [f], configurable: true });
  fire(inp, 'change'); await tick(30);
  assert.ok($('#ask').open && text($('#ask')).includes('Thay toàn bộ'));
  $('#ask [data-a="1"]').click(); await tick(150);
  assert.equal(S.shifts.length, o.stores.shifts.length);
  assert.equal(S.dealers.length, 0);
  assert.equal(S.settings.schema, SCHEMA);
  assert.equal(S.settings.gardenName, 'Vườn nhà Sáu');
  const stored = await db.get('shifts', o.stores.shifts[0].id);
  assert.deepEqual(stored.plotIds, [], 'bản ghi đã nâng được lưu xuống máy');
  for (const s of ['hom-nay', 'nhat-ky', 'kho', 'cong-thuc', 'nhan-cong', 'chi-phi', 'lich', 'ke-hoach', 'cam-nang', 'nhap-file', 'cai-dat']) {
    await go(s);
    assert.ok(!view().includes('Có lỗi'), `màn ${s} mở được: ${view().slice(0, 120)}`);
  }
});

test('dữ liệu cũ đang nằm trên máy được nâng khi mở app', async () => {
  const o = old();
  for (const s of store.DATA) { await db.clear(s); await db.putMany(s, o.stores[s] || []); }
  await db.put('meta', { ...o.settings, id: 'settings' });
  await store.load();
  assert.equal(S.settings.schema, SCHEMA);
  assert.ok(S.shifts.every(s => Array.isArray(s.photoIds)));
  const meta = await db.get('meta', 'settings');
  assert.equal(meta.schema, SCHEMA, 'ghi nhận đã nâng, lần sau không chạy lại');
  const item = await db.get('items', o.stores.items[0].id);
  assert.deepEqual(item.photoIds, []);
});

test('không có lỗi ngầm', () => {
  assert.deepEqual(errors, []);
});
