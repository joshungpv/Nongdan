// Đồng bộ: đẩy, kéo theo số bản, hai máy cùng sửa (bản sau thắng, bản trước còn lấy lại được), xoá, giới hạn, tách vườn.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, signup, q } from './helper.js';

let api, stop, A, B;
before(async () => { ({ api, stop } = await start()); A = await signup(api); B = await signup(api); });
after(() => stop());

const shift = (id, note) => ({ id, date: '2026-12-16', type: 'tuoi', plotIds: ['l1'], materials: [], labor: [], note });
const push = (token, records, schema = 4) => api('POST', '/api/sync/push', { token, body: { records, schema } });
const pull = (token, since = 0, limit) => api('GET', `/api/sync/pull?since=${since}${limit ? '&limit=' + limit : ''}`, { token });

test('đẩy rồi kéo về đúng bản ghi; vườn người khác không thấy', async () => {
  const r = await push(A.token, [
    { store: 'shifts', id: 's1', data: shift('s1', 'Tưới lô 1') },
    { store: 'moves', id: 'm1', data: { id: 'm1', kind: 'use', itemId: 'i1', qty: -2 } },
    { store: 'meta', id: 'garden', data: { id: 'garden', gardenName: 'Vườn Lan' } }
  ]);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.saved.map(x => x.rev), [1, 2, 3]);
  assert.deepEqual(r.body.overwritten, []);
  const p = (await pull(A.token)).body;
  assert.equal(p.rev, 3);
  assert.deepEqual(p.records.map(x => [x.store, x.id, x.rev]), [['shifts', 's1', 1], ['moves', 'm1', 2], ['meta', 'garden', 3]]);
  assert.equal(p.records[0].data.note, 'Tưới lô 1');
  assert.equal((await pull(A.token, 3)).body.records.length, 0);
  assert.equal((await pull(B.token)).body.records.length, 0, 'vườn B trống');
  assert.equal((await api('GET', '/api/me', { token: A.token })).body.garden.schema, 4);
});

test('hai máy cùng sửa một ca: bản gửi sau thắng, bản trước cất lại 30 ngày', async () => {
  // Máy 1 và máy 2 đều đang có s1 ở bản 1
  const m1 = await push(A.token, [{ store: 'shifts', id: 's1', data: shift('s1', 'Máy 1 sửa'), baseRev: 1 }]);
  assert.deepEqual(m1.body.overwritten, []);
  const m2 = await push(A.token, [{ store: 'shifts', id: 's1', data: shift('s1', 'Máy 2 sửa'), baseRev: 1 }]);
  assert.deepEqual(m2.body.overwritten, [{ store: 'shifts', id: 's1' }], 'báo cho máy 2 biết đã đè bản của máy khác');
  const now = (await pull(A.token, 3)).body.records;
  assert.equal(now.length, 1);
  assert.equal(now[0].data.note, 'Máy 2 sửa');
  assert.equal(now[0].replacedRev, m1.body.saved[0].rev, 'máy 1 kéo về biết bản của mình (bản này) đã bị thay');
  const h = (await api('GET', '/api/sync/history/shifts/s1', { token: A.token })).body.versions;
  assert.equal(h[0].data.note, 'Máy 1 sửa', 'bản của máy 1 vẫn lấy lại được');
  // Hai máy cùng thêm ca khác nhau: cả hai đều còn
  await push(A.token, [{ store: 'shifts', id: 's2', data: shift('s2', 'Máy 1 thêm') }]);
  await push(A.token, [{ store: 'shifts', id: 's3', data: shift('s3', 'Máy 2 thêm') }]);
  const all = (await pull(A.token)).body.records.filter(x => x.store === 'shifts');
  assert.deepEqual(all.map(x => x.id).sort(), ['s1', 's2', 's3']);
});

test('xoá: để lại dấu xoá cho máy khác; xoá thứ chưa từng gửi thì bỏ qua', async () => {
  const rev = (await pull(A.token)).body.rev;
  const cur = (await pull(A.token)).body.records.find(x => x.id === 's2');
  const r = await push(A.token, [{ store: 'shifts', id: 's2', deleted: true, baseRev: cur.rev }, { store: 'shifts', id: 'chua-gui', deleted: true }]);
  assert.equal(r.body.saved[1].rev, null);
  const p = (await pull(A.token, rev)).body.records;
  assert.deepEqual(p.map(x => [x.id, x.deleted, x.data]), [['s2', true, null]]);
});

test('kéo theo từng phần khi nhiều', async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ store: 'moves', id: 'mv' + i, data: { id: 'mv' + i, qty: i } }));
  await push(B.token, many);
  const p1 = (await pull(B.token, 0, 20)).body;
  assert.equal(p1.records.length, 20);
  assert.equal(p1.more, true);
  const p2 = (await pull(B.token, p1.rev, 20)).body;
  assert.equal(p2.records.length, 10);
  assert.equal(p2.more, false);
  assert.equal(p2.rev, 30);
});

test('từ chối bản ghi sai dạng, bảng lạ, quá lớn, quá nhiều; app cũ không được đẩy', async () => {
  const bad = async (recs, code, msg) => { const r = await push(A.token, recs); assert.equal(r.status, code, JSON.stringify(r.body)); if (msg) assert.match(r.body.error, msg); };
  await bad([{ store: 'photos', id: 'p', data: { id: 'p' } }], 400, /Không nhận bảng/);
  await bad([{ store: 'shifts', id: 'x', data: { id: 'y' } }], 400, /không khớp/);
  await bad([{ store: 'shifts', id: 'x' }], 400, /thiếu nội dung/);
  await bad([{ store: 'meta', id: 'sheets', data: { id: 'sheets' } }], 400, /phần chung/);
  await bad([{ store: 'notes', id: 'n', data: { id: 'n', text: 'x'.repeat(300 * 1024) } }], 413);
  await bad(Array.from({ length: 501 }, (_, i) => ({ store: 'moves', id: 'z' + i, data: { id: 'z' + i } })), 413, /500/);
  const before = (await pull(A.token)).body.rev;
  await bad([{ store: 'shifts', id: 'ok1', data: shift('ok1') }, { store: 'shifts', id: 'x', data: { id: 'y' } }], 400);
  assert.equal((await pull(A.token)).body.rev, before, 'lỗi một bản thì không ghi bản nào');
  const old = await push(A.token, [{ store: 'shifts', id: 'ok2', data: shift('ok2') }], 3);
  assert.equal(old.status, 409);
  assert.equal(old.body.needUpdate, true);
  assert.equal((await api('POST', '/api/sync/push', { token: A.token, raw: '{hỏng' })).status, 400);
});

test('bản cũ quá 30 ngày được dọn', async () => {
  await q("UPDATE history SET replaced_at = now() - interval '31 days'");
  await push(A.token, [{ store: 'notes', id: 'n1', data: { id: 'n1' } }]);
  assert.equal((await q('SELECT count(*)::int AS n FROM history')).rows[0].n, 0);
});

test('hai máy sửa khác ô của cùng một trụ: gộp lại, không mất phần nào; cùng ô thì bản sau thắng và báo', async () => {
  const C = await signup(api);
  const post = { id: 'l1:9:20', plotId: 'l1', row: 9, col: 20, status: 'theo_doi', note: 'Đổ trụ', job: 'Thay trụ', log: [{ date: '2026-12-21', status: 'theo_doi', note: 'Đổ trụ' }] };
  const r0 = await push(C.token, [{ store: 'posts', id: post.id, data: post }]);
  const rev0 = r0.body.saved[0].rev;
  // Máy 1 sửa ghi chú, máy 2 (chưa kéo về) sửa việc
  const m1 = { ...post, note: 'Đổ trụ, đã chống tạm', log: [...post.log, { date: '2026-12-22', status: 'theo_doi', note: 'Đổ trụ, đã chống tạm' }] };
  await push(C.token, [{ store: 'posts', id: post.id, data: m1, baseRev: rev0, base: post }]);
  const m2 = await push(C.token, [{ store: 'posts', id: post.id, data: { ...post, job: 'Thay trụ bê tông' }, baseRev: rev0, base: post }]);
  assert.deepEqual(m2.body.overwritten, [], 'khác ô thì không ai bị đè');
  assert.equal(m2.body.saved[0].data.note, 'Đổ trụ, đã chống tạm', 'trả bản đã gộp cho máy 2');
  const now = (await pull(C.token)).body.records.find(x => x.id === post.id).data;
  assert.equal(now.note, 'Đổ trụ, đã chống tạm');
  assert.equal(now.job, 'Thay trụ bê tông');
  assert.equal(now.log.length, 2, 'lịch sử trụ giữ dòng của máy 1');
  // Cùng sửa ghi chú: bản sau thắng, báo, bản trước còn trong history
  const rev2 = m2.body.saved[0].rev;
  await push(C.token, [{ store: 'posts', id: post.id, data: { ...now, note: 'Máy 1' }, baseRev: rev2, base: now }]);
  const m4 = await push(C.token, [{ store: 'posts', id: post.id, data: { ...now, note: 'Máy 2' }, baseRev: rev2, base: now }]);
  assert.deepEqual(m4.body.overwritten, [{ store: 'posts', id: post.id }]);
  const h = (await api('GET', `/api/sync/history/posts/${encodeURIComponent(post.id)}`, { token: C.token })).body.versions;
  assert.equal(h[0].data.note, 'Máy 1');
});

test('gộp sổ hai máy: mục giống hệt nhau (cẩm nang mẫu) không tính là đè; khác nội dung thì vẫn báo', async () => {
  const C = await signup(api);
  const g = { id: 'g-tieu-1', crop: 'tieu', order: 1, title: 'Sau thu hoạch', body: 'Tỉa cành, bón phân hữu cơ' };
  await push(C.token, [{ store: 'guide', id: g.id, data: { ...g, updatedAt: 1000 } }]);
  // Máy thứ hai chưa từng kéo về (không có baseRev), gửi đúng mục đó, chỉ khác giờ sửa
  const m2 = await push(C.token, [{ store: 'guide', id: g.id, data: { ...g, updatedAt: 2000 } }]);
  assert.deepEqual(m2.body.overwritten, [], 'giống hệt thì không báo bị đè');
  const m3 = await push(C.token, [{ store: 'guide', id: g.id, data: { ...g, body: 'Ghi chú riêng', updatedAt: 3000 } }]);
  assert.deepEqual(m3.body.overwritten, [{ store: 'guide', id: g.id }], 'khác nội dung thì vẫn báo');
});
