// Tự nâng cấu trúc dữ liệu: chạy một lần, chạy lại không làm gì, giữ dữ liệu cũ, bước lỗi thì không đổi gì.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, rm } from 'node:fs/promises';
import { start, signup, q } from './helper.js';
const { migrate } = await import('../src/migrate.js');

let api, stop;
before(async () => ({ api, stop } = await start()));
after(() => stop());
const BAD = new URL('../migrations/999_thu-loi.sql', import.meta.url);
const GOOD = new URL('../migrations/998_thu-them.sql', import.meta.url);

test('chạy lại không làm gì, bước mới chạy trên dữ liệu cũ, bước lỗi thì không đổi gì', async () => {
  const a = await signup(api);
  assert.deepEqual(await migrate(() => {}), [], 'đã nâng hết');
  try {
    await writeFile(GOOD, 'ALTER TABLE users ADD COLUMN thu_them text;');
    assert.deepEqual(await migrate(() => {}), ['998_thu-them.sql']);
    assert.equal((await q('SELECT count(*)::int AS n FROM users WHERE phone = $1', [a.phone])).rows[0].n, 1, 'dữ liệu cũ còn');
    await writeFile(BAD, 'ALTER TABLE users ADD COLUMN thu_loi text; SELECT * FROM bang_khong_co;');
    await assert.rejects(migrate(() => {}), /999_thu-loi\.sql.*chưa bị đổi/);
    const cols = (await q("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'")).rows.map(r => r.column_name);
    assert.ok(cols.includes('thu_them') && !cols.includes('thu_loi'), 'bước lỗi được huỷ cả');
    assert.ok(!(await q('SELECT name FROM schema_migrations')).rows.some(r => r.name.startsWith('999')));
  } finally {
    await rm(GOOD, { force: true });
    await rm(BAD, { force: true });
  }
  // Hai bản api khởi động cùng lúc
  const both = await Promise.all([migrate(() => {}), migrate(() => {})]);
  assert.deepEqual(both, [[], []]);
});
