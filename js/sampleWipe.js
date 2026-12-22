// Xoá vườn mẫu mà không mất phần bà con tự ghi trong lúc xem thử (VD thêm lô thật ngay trong vườn mẫu).
// Lúc tạo vườn mẫu, app ghi lại mã các dòng mẫu (settings.sampleIds). Lúc xoá: dòng mẫu bỏ đi, dòng tự ghi giữ lại.
// Dòng tự ghi mà gắn với lô, mặt hàng, người làm mẫu (VD ca làm trên Lô A mẫu) thì bỏ theo, vì không còn chỗ dựa.
import { S, DATA, load, setSettings } from './store.js';
import * as db from './db.js';
import { num } from './util.js';

const KEEP = DATA.filter(s => s !== 'guide');
const NAMES = { plots: 'lô', shifts: 'ca làm', items: 'mặt hàng', workers: 'người làm', sales: 'lần thu hoạch, bán', purchases: 'lần nhập hàng', posts: 'trụ', plans: 'việc kế hoạch', seasons: 'vụ', dealers: 'đại lý', notes: 'ghi chú', recipes: 'công thức' };

/** Ghi lại mã các dòng của vườn mẫu vừa tạo */
export const sampleIdsNow = () => Object.fromEntries(KEEP.map(s => [s, (S[s] || []).map(x => x.id)]));

/**
 * Phần tự ghi trong vườn mẫu. null: vườn mẫu tạo từ bản cũ, không biết dòng nào là mẫu.
 * @returns {{ keep: {store: string, rec: any}[], drop: number, text: string } | null}
 */
export function ownInSample() {
  const ids = S.settings.sampleIds;
  if (!ids) return null;
  const mine = new Set(Object.values(ids).flat());
  const own = KEEP.flatMap(s => (S[s] || []).filter(x => !mine.has(x.id)).map(rec => ({ store: s, rec })));
  // Gắn với dòng mẫu: trong bản ghi có nhắc tới mã của một dòng mẫu
  const tied = (/** @type {any} */ rec) => { const j = JSON.stringify(rec); for (const id of mine) if (j.includes(`"${id}"`) || j.includes(`"${id}:`)) return true; return false; };
  const keep = own.filter(o => !tied(o.rec)), drop = own.length - keep.length;
  /** @type {Record<string, number>} */
  const count = {};
  for (const o of keep) if (NAMES[/** @type {keyof NAMES} */ (o.store)]) count[o.store] = (count[o.store] || 0) + 1;
  const text = Object.entries(count).map(([s, n]) => `${num(n)} ${NAMES[/** @type {keyof NAMES} */ (s)]}`).join(', ');
  return { keep, drop, text };
}

/**
 * Bỏ phần vườn mẫu trên máy, giữ phần bà con tự ghi (dùng trước khi tạo tài khoản hay đăng nhập lúc đang xem vườn mẫu,
 * để phần tự ghi được đưa lên tài khoản thay vì bị xoá theo vườn mẫu). Cẩm nang giữ nguyên.
 * @param {{ keep: {store: string, rec: any}[] } | null} own kết quả ownInSample()
 */
export async function dropSample(own) {
  for (const st of KEEP) await db.rawClear(st);
  for (const o of own?.keep || []) await db.rawPut(o.store, o.rec);
  await load();
  const st = S.settings, p = { sample: false, sampleIds: null };
  // Tên vườn, thời tiết, vị trí của vườn mẫu cũng bỏ, không đưa lên tài khoản
  if (st.gardenName === 'Vườn mẫu') p.gardenName = '';
  if (st.weather?.sample) p.weather = null;
  if (st.place === 'Vị trí mẫu') p.place = '';
  await setSettings(p);
}
