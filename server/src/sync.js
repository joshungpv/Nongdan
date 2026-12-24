// Đồng bộ sổ vườn. Mỗi bản ghi của app lưu nguyên dạng JSON, kèm số bản (rev) tăng dần theo vườn.
// Đẩy: máy gửi kèm bản nó đã thấy (base) thì gộp theo từng ô với bản máy khác vừa sửa; ô cả hai cùng sửa khác nhau
// thì bản gửi sau thắng. Bản cũ trên máy chủ luôn được cất vào history 30 ngày. Kéo: mọi bản có rev lớn hơn.
import { config, STORES } from './config.js';
import { q, tx } from './db.js';
import { Fail, readJson } from './http.js';
import { requireUser } from './auth.js';
import { merge3, sameRecord } from './merge.js';

export { merge3 };

const okId = id => typeof id === 'string' && id.length > 0 && id.length <= 100;

export function checkRecord(x) {
  if (!x || typeof x !== 'object') throw new Fail(400, 'Bản ghi không đúng dạng');
  if (!STORES.includes(x.store)) throw new Fail(400, `Không nhận bảng "${String(x.store).slice(0, 30)}"`);
  if (!okId(x.id)) throw new Fail(400, 'Mã bản ghi không đúng');
  if (x.store === 'meta' && x.id !== 'garden') throw new Fail(400, 'Chỉ đồng bộ phần chung của cài đặt vườn');
  if (!x.deleted) {
    if (!x.data || typeof x.data !== 'object' || Array.isArray(x.data)) throw new Fail(400, 'Bản ghi thiếu nội dung');
    if (x.data.id !== x.id) throw new Fail(400, 'Mã bản ghi không khớp nội dung');
    if (Buffer.byteLength(JSON.stringify(x.data)) > config.maxRecord) throw new Fail(413, 'Một bản ghi quá lớn');
  }
  const base = x.base && typeof x.base === 'object' && !Array.isArray(x.base) ? x.base : null;
  if (base && Buffer.byteLength(JSON.stringify(base)) > config.maxRecord) throw new Fail(413, 'Một bản ghi quá lớn');
  const baseRev = x.baseRev == null ? null : Number(x.baseRev);
  if (baseRev !== null && !(Number.isInteger(baseRev) && baseRev >= 0)) throw new Fail(400, 'Số bản không đúng');
  return { store: x.store, id: x.id, data: x.deleted ? null : x.data, deleted: !!x.deleted, baseRev, base };
}

export async function push(gardenId, list, schema) {
  if (!Array.isArray(list)) throw new Fail(400, 'Thiếu danh sách bản ghi');
  if (list.length > config.maxPush) throw new Fail(413, `Gửi tối đa ${config.maxPush} bản ghi một lần`);
  const recs = list.map(checkRecord);
  return tx(async db => {
    const g = (await db.query('SELECT rev, schema FROM gardens WHERE id = $1 FOR UPDATE', [gardenId])).rows[0];
    schema = Number(schema) || 0;
    if (schema < g.schema) throw new Fail(409, 'App trên máy này là bản cũ. Tải lại app rồi đồng bộ.', { needUpdate: true, schema: g.schema });
    let rev = g.rev;
    const saved = [], overwritten = [];
    for (const x of recs) {
      const cur = (await db.query('SELECT data, deleted, rev FROM records WHERE garden_id = $1 AND store = $2 AND id = $3', [gardenId, x.store, x.id])).rows[0];
      let merged = null, replaced = null;
      if (cur && x.baseRev !== cur.rev) {
        // Máy khác đã sửa sau lần máy này kéo về: giữ bản cũ để lấy lại được, rồi gộp theo từng ô nếu được
        // Cả hai cùng xoá, hay hai bản giống hệt nhau (gộp sổ hai máy có cùng mục cẩm nang mẫu) thì không ai mất gì
        let lost = !(cur.deleted && x.deleted) && !(x.data && cur.data && !cur.deleted && sameRecord(x.data, cur.data));
        if (x.base && x.data && cur.data && !cur.deleted) {
          const m = merge3(x.base, x.data, cur.data);
          merged = m.data; x.data = m.data; lost = m.clash;
        }
        if (lost) { overwritten.push({ store: x.store, id: x.id }); replaced = cur.rev; }
        await db.query('INSERT INTO history (garden_id, store, id, data, deleted, rev) VALUES ($1, $2, $3, $4, $5, $6)', [gardenId, x.store, x.id, cur.data, cur.deleted, cur.rev]);
      }
      if (!cur && x.deleted) { saved.push({ store: x.store, id: x.id, rev: null }); continue; } // xoá thứ chưa từng gửi
      rev++;
      // replaced_rev: bản của máy kia vừa bị thay, để máy đó được báo khi kéo về
      await db.query(`INSERT INTO records (garden_id, store, id, data, deleted, rev, replaced_rev, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, now())
        ON CONFLICT (garden_id, store, id) DO UPDATE SET data = EXCLUDED.data, deleted = EXCLUDED.deleted, rev = EXCLUDED.rev, replaced_rev = EXCLUDED.replaced_rev, updated_at = now()`,
      [gardenId, x.store, x.id, x.data, x.deleted, rev, replaced]);
      saved.push(merged ? { store: x.store, id: x.id, rev, data: merged } : { store: x.store, id: x.id, rev });
    }
    await db.query('UPDATE gardens SET rev = $2, schema = GREATEST(schema, $3) WHERE id = $1', [gardenId, rev, schema]);
    await db.query("DELETE FROM history WHERE garden_id = $1 AND replaced_at < now() - interval '30 days'", [gardenId]);
    return { saved, overwritten, rev };
  });
}

export async function pull(gardenId, since, limit = config.pullLimit) {
  since = Math.max(0, Number(since) || 0);
  const rows = (await q('SELECT store, id, data, deleted, rev, replaced_rev AS "replacedRev" FROM records WHERE garden_id = $1 AND rev > $2 ORDER BY rev LIMIT $3', [gardenId, since, limit + 1])).rows;
  const more = rows.length > limit;
  const records = rows.slice(0, limit);
  const g = (await q('SELECT rev, schema FROM gardens WHERE id = $1', [gardenId])).rows[0];
  return { records, rev: more ? records.at(-1).rev : g.rev, more, schema: g.schema };
}

export function syncRoutes(r) {
  r.post('/api/sync/push', async req => {
    const u = await requireUser(req);
    const b = await readJson(req);
    return push(u.garden_id, b.records, b.schema);
  });
  r.get('/api/sync/pull', async req => {
    const u = await requireUser(req);
    const limit = Math.min(config.pullLimit, Math.max(1, Number(req.query.get('limit')) || config.pullLimit));
    return pull(u.garden_id, req.query.get('since'), limit);
  });
  // Lấy lại bản bị máy khác ghi đè (30 ngày)
  r.get('/api/sync/history/:store/:id', async req => {
    const u = await requireUser(req);
    const rows = (await q('SELECT data, deleted, rev, replaced_at FROM history WHERE garden_id = $1 AND store = $2 AND id = $3 ORDER BY replaced_at DESC LIMIT 20', [u.garden_id, req.params.store, req.params.id])).rows;
    return { versions: rows.map(x => ({ data: x.data, deleted: x.deleted, rev: x.rev, replacedAt: x.replaced_at })) };
  });
}
