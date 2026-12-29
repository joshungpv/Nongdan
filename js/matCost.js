// @ts-check
// Tiền vật tư của một ca làm. Ca đã lưu thì giữ giá lúc ghi: mở ca cũ bấm Lưu (sửa ghi chú, thêm ảnh)
// không làm đổi chi phí vụ cũ theo giá phân, thuốc mấy năm sau (dùng thử 29/12/2026, sổ 5 vụ: ca 6/2021 tăng 17%).
// Đổi số lượng thì giữ giá mỗi đơn vị cũ; dòng vật tư mới, hay dòng cũ chưa có giá, thì lấy giá trong kho (priceOf).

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
