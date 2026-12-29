// @ts-check
// Tiền vật tư của một ca làm. Ca đã lưu thì giữ giá lúc ghi: mở ca cũ bấm Lưu (sửa ghi chú, thêm ảnh)
// không làm đổi chi phí vụ cũ theo giá phân, thuốc mấy năm sau (dùng thử 29/12/2026, sổ 5 vụ: ca 6/2021 tăng 17%).
// Đổi số lượng thì giữ giá mỗi đơn vị cũ; dòng vật tư mới, hay dòng cũ chưa có giá, thì lấy giá trong kho (priceOf).

/**
 * Giá bình quân của hàng đang còn trong kho (bình quân gia quyền di động): mỗi lần nhập tính lại giá theo
 * hàng còn lại cộng hàng mới, lần dùng lấy hàng ra theo giá đó. Phân, thuốc lên giá thì vụ mới dùng giá mới,
 * không bị kéo xuống bởi giá mua từ 5 năm trước (dùng thử 29/12/2026: NPK 18.252 đ/kg trong khi giá 2026 là 19.500 đ/kg).
 * upTo: chỉ tính các dòng kho tới ngày đó (giá lúc làm ca). Cùng ngày thì nhập trước, dùng sau. Không có giá nào thì 0.
 * @param {{ itemId: string, date?: string, qty?: any, price?: any }[]} moves
 * @param {string} itemId
 */
export function stockPrice(moves, itemId, upTo = '') {
  const ms = moves.filter(m => m.itemId === itemId && (!upTo || String(m.date || '') <= upTo))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (+b.qty > 0 ? 1 : 0) - (+a.qty > 0 ? 1 : 0));
  let q = 0, v = 0, avg = 0;
  for (const m of ms) {
    const x = +m.qty || 0, price = +m.price || 0;
    if (x > 0) {
      if (!(price > 0) && !avg) continue; // nhập không ghi giá, chưa có giá nào để theo: bỏ qua như trước
      if (q < 0) { q = 0; v = 0; } // kho âm (quên ghi lần nhập): tính lại từ lần nhập này
      q += x; v += price > 0 ? price : x * avg;
      avg = v / q;
    } else if (x < 0) { q += x; v = q > 0 ? q * avg : 0; }
  }
  return avg;
}

/**
 * @param {{ itemId: string, qty: any, cost?: any }[]} old dòng vật tư của ca trước khi sửa
 * @param {{ itemId: string, qty: any }[]} lines dòng vật tư mới
 * @param {(itemId: string) => number} priceOf giá mỗi đơn vị trong kho
 */
export function lineCosts(old, lines, priceOf) {
  return lines.map(l => {
    const qty = +l.qty;
    const o = old.find(x => x.itemId === l.itemId && +x.qty > 0 && +(x.cost || 0) > 0);
    const cost = o ? (+o.qty === qty ? +(o.cost || 0) : Math.round(qty * +(o.cost || 0) / +o.qty)) : Math.round(qty * priceOf(l.itemId));
    return { itemId: l.itemId, qty, cost };
  });
}
