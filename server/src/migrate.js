// Tự nâng cấu trúc dữ liệu mỗi lần khởi động: chạy các file migrations/NNN_*.sql chưa chạy, theo thứ tự.
// Mỗi file một giao dịch; khoá để hai bản api không chạy cùng lúc. Chỉ nâng tiến, không lùi.
import { readdir, readFile } from 'node:fs/promises';
import { pool } from './db.js';

const DIR = new URL('../migrations/', import.meta.url);
const LOCK = 7140260; // số khoá riêng của Nongdan

export async function migrate(log = console.log) {
  const files = (await readdir(DIR)).filter(f => /^\d{3}_.+\.sql$/.test(f)).sort();
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock($1)', [LOCK]);
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map(r => r.name));
    const ran = [];
    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(new URL(f, DIR), 'utf8');
      try {
        await c.query('BEGIN');
        await c.query(sql);
        await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw new Error(`Nâng dữ liệu lỗi ở ${f}: ${e.message}. Dữ liệu cũ chưa bị đổi.`, { cause: e });
      }
      ran.push(f);
      log(`Đã nâng dữ liệu: ${f}`);
    }
    return ran;
  } finally {
    await c.query('SELECT pg_advisory_unlock($1)', [LOCK]).catch(() => {});
    c.release();
  }
}
