// @ts-check
// Dòng "dùng" trong kho của mỗi ca làm. Dùng thử 26/12/2026: hai máy chung tài khoản cùng sửa một ca bón 6 bao NPK,
// đồng bộ xong kho có hai dòng "dùng 6 bao" cho cùng ca (mỗi lần lưu ca, mỗi máy tạo dòng mới với mã ngẫu nhiên),
// nhập 10 bao còn -2 bao. Nay mã dòng cố định theo ca và mặt hàng, nên hai máy ghi trùng một dòng; và sau khi lấy
// thay đổi từ máy khác (hay lúc mở app), app soát lại: dòng dùng kho của mỗi ca phải khớp vật tư trong ca đó.
// Không nhập gì để store.js, cloud.js dùng được mà không vòng nhau.

/** Mã dòng dùng kho của món thứ k (0, 1…) cùng mặt hàng trong ca. */
export const useId = (/** @type {string} */ shiftId, /** @type {string} */ itemId, k = 0) => `${shiftId}~dung~${itemId}${k ? '~' + k : ''}`;

/** Các dòng dùng kho mà ca sh phải có (theo vật tư đã ghi trong ca). */
export function useMoves(/** @type {any} */ sh) {
  /** @type {Record<string, number>} */
  const seen = {};
  return (sh.materials || []).filter((/** @type {any} */ l) => l.itemId && +l.qty > 0).map((/** @type {any} */ l) => {
    const k = seen[l.itemId] = (seen[l.itemId] ?? -1) + 1;
    return { id: useId(sh.id, l.itemId, k), itemId: l.itemId, date: sh.date, qty: -l.qty, price: 0, kind: 'use', shiftId: sh.id };
  });
}

const r3 = (/** @type {number} */ x) => Math.round(x * 1000) / 1000;

/**
 * Soát dòng dùng kho của mọi ca: thừa (trùng, của ca đã xoá) thì bỏ, thiếu hay sai thì ghi lại.
 * Mặt hàng nào của ca đã khớp tổng số lượng và ngày thì để nguyên (sổ cũ có mã ngẫu nhiên không phải ghi lại).
 * Ca không có dòng dùng kho nào thì để nguyên: đó là ca nhập từ Excel chọn "không trừ kho", hay ca không dùng vật tư.
 * Trả về số dòng đã sửa.
 * @param {any} S @param {{ save: (s: string, o: any) => Promise<any>, remove: (s: string, id: string) => Promise<any> }} st
 */
export async function fixUseMoves(S, { save, remove }) {
  const shifts = new Map(S.shifts.map((/** @type {any} */ s) => [s.id, s]));
  /** @type {Map<string, any[]>} */
  const have = new Map();
  for (const m of S.moves) if (m.shiftId && m.kind === 'use') { if (!have.has(m.shiftId)) have.set(m.shiftId, []); have.get(m.shiftId)?.push(m); }
  let fixed = 0;
  for (const [sid, list] of have) if (!shifts.has(sid)) for (const m of list) { await remove('moves', m.id); fixed++; }
  for (const sh of shifts.values()) {
    const got = have.get(sh.id);
    if (!got) continue;
    const want = useMoves(sh);
    for (const item of new Set([...want, ...got].map(m => m.itemId))) {
      const w = want.filter(m => m.itemId === item), g = got.filter(m => m.itemId === item);
      const sum = (/** @type {any[]} */ a) => r3(a.reduce((t, m) => t + (+m.qty || 0), 0));
      if (sum(w) === sum(g) && g.every(m => m.date === sh.date)) continue;
      for (const m of g) if (!w.some(x => x.id === m.id)) { await remove('moves', m.id); fixed++; }
      for (const m of w) { const cur = g.find(x => x.id === m.id); if (!cur || cur.qty !== m.qty || cur.date !== m.date) { await save('moves', m); fixed++; } }
    }
  }
  return fixed;
}
