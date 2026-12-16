// Sơ đồ trụ: chia lô thành hàng × trụ, chạm trụ để ghi bệnh, chết, trồng dặm, ảnh, giao việc.
// Chỉ trụ có chuyện mới được lưu.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { S, store, tick, $, $$, go, set, text, view, shared } = env;
after(() => env.close());
const { today } = await import('../js/util.js');
const { SCHEMA, upgrade } = await import('../js/migrate.js');
const posts = { ...(await import('../js/posts.js')), ...(await import('../js/views/postMap.js')) };
const t = today();

test('lô chưa chia hàng: nhập số hàng và số trụ thì app vẽ sơ đồ', async () => {
  await store.save('plots', { id: 'a', name: 'Lô đồi', crop: 'tieu', trees: '' });
  await store.save('workers', { id: 'w1', name: 'Anh Tư', rate: 300000 });
  await go('#so-do');
  assert.ok(view().includes('Lô đồi: chia hàng và trụ'), view().slice(0, 300));
  set($('#p-rows'), '4'); set($('#p-cols'), '6');
  $('[data-setsave]').click(); await tick(80);
  const p = store.byId('plots', 'a');
  assert.equal(p.rows, 4); assert.equal(p.cols, 6);
  assert.equal(p.trees, 24, 'chưa ghi số trụ thì lấy hàng × trụ');
  assert.equal($$('.pmap button.pm').length, 24);
  assert.ok(view().includes('4 hàng × 6 trụ = 24 trụ'));
  assert.equal(S.posts.length, 0, 'không lưu trụ nào khi chưa ghi');
});

test('chạm một trụ, ghi bệnh và giao việc', async () => {
  $('.pmap [data-r="2"][data-c="3"]').click(); await tick();
  assert.ok(text($('#sheet h2')).includes('Lô đồi · Hàng 2, trụ 3'));
  $('#sheet [data-iss="Vàng lá"]').click();
  $('#sheet [data-job="Phun thuốc gốc"]').click();
  set($('#sheet #po-worker'), 'w1', 'change');
  $('#sheet [data-save]').click(); await tick(80);
  const x = store.byId('posts', 'a:2:3');
  assert.ok(x, 'mã trụ là lô:hàng:trụ');
  assert.equal(x.status, 'benh', 'chọn bệnh hay gặp thì tình trạng là Bệnh');
  assert.equal(x.note, 'Vàng lá');
  assert.equal(x.job, 'Phun thuốc gốc');
  assert.equal(x.workerId, 'w1');
  assert.equal(x.date, t);
  assert.equal(x.log.length, 1);
  const cell = $('.pmap [data-r="2"][data-c="3"]');
  assert.ok(cell.classList.contains('s-benh') && cell.classList.contains('new') && cell.classList.contains('job'), cell.className);
  assert.match(cell.getAttribute('aria-label'), /Hàng 2, trụ 3: Bệnh, Vàng lá, việc: Phun thuốc gốc/);
  assert.ok(view().includes('Việc theo trụ chưa làm'));
  assert.ok(view().includes('Bệnh 1'), 'chú thích đếm số trụ bệnh');
});

test('đổi tình trạng thì thêm vào lịch sử trụ', async () => {
  posts.openPost(store.byId('plots', 'a'), 2, 3); await tick();
  $('#sheet [data-st="chet"]').click();
  set($('#sheet #po-note'), 'Chết nhanh sau mưa');
  $('#sheet [data-save]').click(); await tick(80);
  const x = store.byId('posts', 'a:2:3');
  assert.equal(x.status, 'chet');
  assert.equal(x.log.length, 2);
  assert.equal(x.job, 'Phun thuốc gốc', 'việc giữ nguyên');
  posts.openPost(store.byId('plots', 'a'), 2, 3); await tick();
  assert.ok(text($('#sheet')).includes('Đã ghi trước đây'));
  $('#sheet').close();
});

test('gửi danh sách việc cho người làm, rồi bấm Xong', async () => {
  await go('#so-do');
  $('[data-jobshare]').click(); await tick(40);
  assert.match(shared.data.text, /Anh Tư:\nLô đồi\n- Hàng 2, trụ 3: Phun thuốc gốc \(Chết nhanh sau mưa\)/);
  $('[data-jobdone="a:2:3"]').click(); await tick(80);
  assert.equal(store.byId('posts', 'a:2:3').jobDone, true);
  assert.ok(!view().includes('Việc theo trụ chưa làm'));
});

test('tìm trụ theo số hàng và số trụ', async () => {
  set($('#pm-r'), '9'); set($('#pm-c'), '1');
  $('[data-find]').click(); await tick();
  assert.ok(!$('#sheet').open, 'hàng 9 không có thì không mở');
  set($('#pm-r'), '4'); set($('#pm-c'), '6');
  $('[data-find]').click(); await tick();
  assert.ok(text($('#sheet h2')).includes('Hàng 4, trụ 6'));
  $('#sheet [data-st="trong"]').click();
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(store.byId('posts', 'a:4:6').status, 'trong');
});

test('bỏ hết ghi chép thì trụ trở lại bình thường, không còn bản ghi', async () => {
  posts.openPost(store.byId('plots', 'a'), 4, 6); await tick();
  $('#sheet [data-st=""]').click();
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(store.byId('posts', 'a:4:6'), undefined);
});

test('bớt số hàng thì báo trụ đã ghi nằm ngoài sơ đồ', async () => {
  await store.save('plots', { ...store.byId('plots', 'a'), rows: 1 });
  await go('#so-do'); await tick();
  assert.ok(view().includes('1 trụ đã ghi nằm ngoài sơ đồ'), view().slice(0, 600));
  await store.save('plots', { ...store.byId('plots', 'a'), rows: 4 });
});

test('lô cà phê gọi là cây; Cài đặt có ô sơ đồ và nút mở', async () => {
  await store.save('plots', { id: 'b', name: 'Rẫy cà phê', crop: 'ca_phe', trees: 500 });
  const { openPlot } = await import('../js/views/settings.js');
  openPlot(store.byId('plots', 'b')); await tick();
  assert.ok(text($('#sheet')).includes('Số cây mỗi hàng'));
  set($('#sheet #p-rows'), '5');
  $('#sheet [data-save]').click(); await tick(40);
  assert.ok($('#sheet').open, 'nhập thiếu số cây mỗi hàng thì chưa lưu');
  set($('#sheet #p-cols'), '20');
  $('#sheet [data-save]').click(); await tick(80);
  assert.equal(store.byId('plots', 'b').rows, 5);
  assert.equal(store.byId('plots', 'b').trees, 500, 'số cây đã ghi giữ nguyên');
  openPlot(store.byId('plots', 'b')); await tick();
  $('#sheet [data-map]').click(); await tick(80);
  assert.ok(view().includes('Rẫy cà phê'));
  assert.ok(view().includes('5 hàng × 20 cây'));
});

test('xoá lô thì xoá luôn các trụ đã ghi của lô', async () => {
  await posts.savePost(store.byId('plots', 'b'), 1, 1, { status: 'benh', note: 'Rỉ sắt' });
  const { openPlot } = await import('../js/views/settings.js');
  openPlot(store.byId('plots', 'b')); await tick();
  $('#sheet [data-del]').click(); await tick();
  assert.match(text($('#ask')), /1 cây đã ghi trên sơ đồ cũng bị xoá/);
  $('#ask [data-a="1"]').click(); await tick(80);
  assert.equal(store.byId('plots', 'b'), undefined);
  assert.equal(posts.postsOf('b').length, 0);
});

test('sao lưu, file cũ và máy chủ đều có bảng trụ', async () => {
  assert.ok(store.DATA.includes('posts'));
  const up = upgrade({ version: 4, stores: { posts: [{ id: 'x:1:1', plotId: 'x', row: 1, col: 1, status: 'benh' }] } }, store.DATA);
  assert.equal(SCHEMA, 5);
  assert.deepEqual(up.stores.posts[0].photoIds, []);
  assert.deepEqual(up.stores.posts[0].log, []);
  assert.deepEqual(upgrade({ version: 4, stores: {} }, store.DATA).stores.posts, []);
  const bk = await import('../js/backup.js');
  assert.ok(bk.snapshot().stores.posts.some(x => x.id === 'a:2:3'));
  const { STORES } = await import('../server/src/config.js');
  for (const s of store.DATA) assert.ok(STORES.includes(s), `máy chủ nhận bảng ${s}`);
});

test('file Excel có trang Sơ đồ trụ', async () => {
  const { exportSheets } = await import('../js/exporter.js');
  const sh = exportSheets().find(s => s.name === 'Sơ đồ trụ');
  assert.ok(sh);
  assert.deepEqual(sh.rows[1].slice(0, 7), ['Lô đồi', 2, 3, 'Chết', 'Chết nhanh sau mưa', t.split('-').reverse().join('/'), 'Phun thuốc gốc']);
  assert.equal(sh.rows[1][7], 'Đã làm');
  assert.equal(sh.rows[1][8], 'Anh Tư');
});

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
