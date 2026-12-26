// @ts-check
// Gộp người làm trùng tên. Hay gặp khi nhiều máy dùng chung một tài khoản: hai máy cùng thêm "Anh Lộc" là người
// mới lúc một máy mất sóng, đồng bộ xong có hai Anh Lộc và tiền công tách hai dòng (dùng thử 26/12/2026).
// Không tự gộp, vì có thể có hai người thật cùng tên: Nhân công hiện lời nhắc, người dùng bấm Gộp.
import { S, save, remove } from './store.js';

const key = (/** @type {any} */ n) => String(n || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

/** Các nhóm người cùng tên (từ 2 người trở lên), mỗi nhóm là danh sách người. */
export function twins() {
  /** @type {Map<string, any[]>} */
  const m = new Map();
  for (const w of S.workers) { const k = key(w.name); if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k)?.push(w); }
  return [...m.values()].filter(g => g.length > 1);
}

/** Số lần một người được dùng: dòng công trong ca, lần trả tiền, việc theo trụ. */
function uses(/** @type {string} */ id) {
  let n = 0;
  for (const s of S.shifts) for (const l of s.labor || []) if (l.workerId === id) n++;
  for (const p of S.payments) if (p.workerId === id) n++;
  for (const x of S.posts || []) if (x.workerId === id) n++;
  return n;
}

/**
 * Gộp các người trong nhóm về một người (người được dùng nhiều nhất): công trong các ca, tiền đã trả, việc theo trụ
 * chuyển hết về người đó; số điện thoại, giá công còn trống thì lấy của người kia. Trả về người được giữ.
 * @param {any[]} group
 */
export async function mergeWorkers(group) {
  const list = group.map(w => S.workers.find(x => x.id === w.id)).filter(Boolean);
  if (list.length < 2) return list[0] || null;
  list.sort((a, b) => uses(b.id) - uses(a.id) || (a.createdAt || a.updatedAt || 0) - (b.createdAt || b.updatedAt || 0));
  const [keep, ...rest] = list;
  const ids = new Set(rest.map(w => w.id));
  const fill = { ...keep };
  for (const w of rest) for (const f of ['phone', 'rate', 'rateKg', 'note']) if (!fill[f] && w[f]) fill[f] = w[f];
  await save('workers', fill);
  for (const s of S.shifts.filter(s => (s.labor || []).some(l => ids.has(l.workerId)))) {
    await save('shifts', { ...s, labor: s.labor.map(l => ids.has(l.workerId) ? { ...l, workerId: keep.id } : l) });
  }
  for (const p of S.payments.filter(p => ids.has(p.workerId))) await save('payments', { ...p, workerId: keep.id });
  for (const x of (S.posts || []).filter(x => ids.has(x.workerId))) await save('posts', { ...x, workerId: keep.id });
  for (const id of ids) await remove('workers', id);
  return fill;
}
