// Gộp ba bên cho đồng bộ (bản máy gửi đã thấy, bản nó gửi, bản máy khác vừa ghi). Không phụ thuộc gì,
// để test của app (tests/fakeServer.js) dùng chung đúng luật với máy chủ.

// So sánh không phụ thuộc thứ tự khoá (jsonb của PostgreSQL xếp lại khoá)
const stable = v => Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',')}}` : JSON.stringify(v ?? null);
const same = (a, b) => stable(a) === stable(b);
const SKIP = new Set(['id', 'updatedAt']);
const strip = o => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !SKIP.has(k)));

/** Hai bản giống hệt nhau (không kể giờ sửa): VD gộp sổ hai máy, mục cẩm nang mẫu có sẵn ở cả hai máy. Không tính là đè nhau. */
export const sameRecord = (a, b) => same(strip(a), strip(b));

/**
 * Gộp ba bên theo từng ô (khoá cấp ngoài): base là bản máy gửi đã thấy, mine là bản nó gửi, cur là bản máy khác vừa ghi.
 * Ô máy gửi không đổi thì giữ của cur. Ô cả hai cùng đổi và khác nhau thì lấy của máy gửi và báo clash.
 * Riêng log (lịch sử một trụ) thì nối hai bên lại, không mất dòng nào.
 */
export function merge3(base, mine, cur) {
  const out = { ...cur };
  let clash = false;
  for (const k of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    if (SKIP.has(k) || same(mine[k], base[k])) continue;
    if (k === 'log' && Array.isArray(mine[k]) && Array.isArray(cur[k])) {
      const seen = new Set(), all = [...cur[k], ...mine[k]].filter(l => !seen.has(stable(l)) && seen.add(stable(l)));
      out[k] = all.sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || ''))).slice(-30);
      continue;
    }
    if (!same(cur[k], base[k]) && !same(cur[k], mine[k])) clash = true;
    if (mine[k] === undefined) delete out[k]; else out[k] = mine[k];
  }
  out.id = mine.id;
  if (cur.updatedAt || mine.updatedAt) out.updatedAt = Math.max(+cur.updatedAt || 0, +mine.updatedAt || 0);
  return { data: out, clash };
}
