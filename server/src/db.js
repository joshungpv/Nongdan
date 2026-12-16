// Kết nối PostgreSQL. Đọc PGHOST, PGUSER, PGPASSWORD, PGDATABASE, PGPORT (docker compose đặt sẵn).
import pg from 'pg';

pg.types.setTypeParser(20, v => Number(v)); // bigint (rev) đọc thành số
export const pool = new pg.Pool({ max: Number(process.env.PG_POOL) || 10 });

export const q = (text, params) => pool.query(text, params);

// Chạy fn trong một giao dịch; lỗi thì huỷ cả giao dịch
export async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

// Chờ cơ sở dữ liệu sẵn sàng (lúc mới khởi động cả hệ thống)
export async function waitForDb(tries = 30, wait = 1000) {
  for (let i = 1; ; i++) {
    try { await q('SELECT 1'); return; } catch (e) {
      if (i >= tries) throw e;
      await new Promise(r => setTimeout(r, wait));
    }
  }
}
