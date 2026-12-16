// @ts-check
// Phiên bản dữ liệu của Nongdan và các bước nâng cấp.
// Dùng cho cả dữ liệu trên máy (lúc mở app) và file sao lưu cũ (lúc mở file hoặc lấy về từ Google Sheets).
//
// Khi đổi cách lưu một loại dữ liệu:
//   1. tăng SCHEMA lên 1,
//   2. thêm STEPS[SCHEMA - 1]: hàm sửa dữ liệu từ bản cũ sang bản mới, chạy lại nhiều lần vẫn đúng,
//   3. thêm test trong tests/migrate.test.js với một file sao lưu kiểu cũ.

/** Bản dữ liệu hiện tại. File sao lưu ghi số này ở trường "version". */
export const SCHEMA = 5;

/** Các trường danh sách mà màn hình dùng thẳng, bản cũ có thể thiếu. */
const LISTS = {
  shifts: ['plotIds', 'materials', 'labor', 'photoIds'],
  items: ['photoIds'],
  recipes: ['lines'],
  plans: ['plotIds', 'materials'],
  notes: ['plotIds'],
  purchases: ['lines', 'photoIds'],
  sales: ['plotIds'],
  posts: ['photoIds', 'log'],
};

/** @typedef {Record<string, any[]>} Stores */
/** Mỗi bản ghi có đủ các trường danh sách. @param {Stores} d */
const fixLists = d => {
  for (const [store, fields] of Object.entries(LISTS)) {
    for (const r of d[store] || []) for (const f of fields) if (!Array.isArray(r[f])) r[f] = r[f] == null || r[f] === '' ? [] : [r[f]];
  }
};

/**
 * STEPS[n] nâng dữ liệu từ bản n lên bản n + 1. Sửa thẳng trên bản sao được đưa vào.
 * @type {Record<number, (d: Stores) => void>}
 */
const STEPS = {
  // Bản 1 (trước tháng 12/2026): thiếu các bảng đại lý, kế hoạch, sổ tay, lần nhập, nhóm,
  // và một số bản ghi thiếu danh sách ảnh, lô. Bảng thiếu đã thành [] ở upgrade().
  1: fixLists,
  // Bản 2 (đến 14/12/2026): chưa có bảng thu hoạch và bán. Bảng thiếu đã thành [] ở upgrade().
  // Lên bản 3 để app cũ không mở file sao lưu mới rồi làm rơi mất phần thu hoạch và bán.
  2: fixLists,
  // Bản 3 (đến 15/12/2026): tiền công chỉ tính theo công. Bản 4 thêm trả theo ký hái (by: 'kg')
  // và dòng phơi (kind 'phoi') trong bảng thu hoạch. Dòng công cũ ghi rõ là theo công;
  // lên bản 4 để app cũ không mở file sao lưu mới rồi tính sai tiền công trả theo ký.
  3: d => {
    fixLists(d);
    for (const s of d.shifts || []) for (const l of s.labor || []) if (l && l.by !== 'kg') l.by = 'cong';
  },
  // Bản 4 (đến 16/12/2026): chưa có sơ đồ trụ. Bảng trụ thiếu đã thành [] ở upgrade().
  // Lên bản 5 để app cũ không mở file sao lưu mới rồi làm rơi mất các trụ đã ghi.
  4: fixLists,
};

/** Bản dữ liệu của một file sao lưu (file không ghi thì coi là bản 1). @param {any} o */
export const versionOf = o => Math.max(1, Math.floor(Number(o && o.version) || 1));

/**
 * Nâng một bản sao lưu lên bản hiện tại. Không sửa đối tượng đưa vào.
 * @param {{ version?: number, stores?: Record<string, any> }} o
 * @param {string[]} storeNames các bảng cần có trong kết quả
 * @returns {{ version: number, from: number, stores: Stores }}
 */
export function upgrade(o, storeNames) {
  const from = versionOf(o);
  if (from > SCHEMA) throw new Error('File này làm từ bản Nongdan mới hơn. Hãy tắt hẳn app, mở lại cho app tự cập nhật rồi thử lại.');
  /** @type {Stores} */
  const stores = {};
  for (const s of storeNames) {
    const a = o && o.stores ? o.stores[s] : null;
    stores[s] = Array.isArray(a) ? a.filter(r => r && typeof r === 'object' && r.id).map(r => structuredClone(r)) : [];
  }
  for (let v = from; v < SCHEMA; v++) STEPS[v](stores);
  return { version: SCHEMA, from, stores };
}
