// @ts-check
// Sơ đồ trụ: mỗi lô chia thành hàng × trụ (cây với cà phê, sầu riêng), đúng cách bà con gọi ngoài vườn.
// Chỉ lưu trụ có chuyện (bảng posts): bệnh, chết, trồng dặm, chỗ trống, việc cần làm. Trụ bình thường không lưu,
// nên lô vài nghìn trụ vẫn nhẹ. Mã của một trụ là lô:hàng:trụ, hai máy cùng ghi một trụ thì vẫn là một bản ghi.
import { S, byId, save, remove, treeWord } from './store.js';
import { today, diffDays } from './util.js';
import * as db from './db.js';

/** Tình trạng trụ, theo thứ tự hiện trên chú thích. */
export const STATUS = [
  ['benh', 'Bệnh'],
  ['theo_doi', 'Cần theo dõi'],
  ['chet', 'Chết'],
  ['dam', 'Trồng dặm'],
  ['trong', 'Chỗ trống'],
  ['khoe', 'Đã khoẻ lại'],
];
export const statusName = (/** @type {string} */ id) => (STATUS.find(s => s[0] === id) || ['', 'Không ghi'])[1];

/** Bệnh, chuyện hay gặp: bấm để điền nhanh vào ghi chú. */
export const ISSUES = {
  tieu: ['Vàng lá', 'Chết nhanh', 'Chết chậm', 'Tuyến trùng', 'Rệp sáp', 'Thán thư', 'Đổ trụ'],
  ca_phe: ['Vàng lá', 'Rỉ sắt', 'Khô cành', 'Rệp sáp', 'Tuyến trùng', 'Gãy đổ'],
  sau_rieng: ['Xì mủ', 'Vàng lá', 'Cháy lá', 'Rệp sáp', 'Gãy cành'],
  khac: ['Vàng lá', 'Sâu bệnh', 'Gãy đổ'],
};
export const issuesOf = (/** @type {string} */ crop) => ISSUES[/** @type {keyof ISSUES} */ (crop)] || ISSUES.khac;
/** Việc hay giao theo trụ. */
export const JOBS = ['Phun thuốc gốc', 'Tưới gốc', 'Bón vôi', 'Nhổ bỏ', 'Trồng dặm', 'Thay trụ', 'Buộc dây'];

/** Trụ ghi tình trạng trong số ngày này được viền đậm trên sơ đồ, để thấy bệnh mới lan tới đâu. */
export const NEW_DAYS = 14;
/** Giữ tối đa bao nhiêu lần ghi trong lịch sử một trụ. */
const LOG_MAX = 30;

export const postId = (/** @type {string} */ plotId, /** @type {number} */ row, /** @type {number} */ col) => `${plotId}:${row}:${col}`;
export const hasLayout = (/** @type {any} */ p) => +p?.rows > 0 && +p?.cols > 0;
export const postsOf = (/** @type {string} */ plotId) => (S.posts || []).filter(x => x.plotId === plotId);
export const postName = (/** @type {any} */ x, /** @type {string} */ crop) => `Hàng ${x.row}, ${treeWord(crop)} ${x.col}`;
/** Trụ nằm ngoài sơ đồ (người dùng bớt số hàng hay số trụ sau khi đã ghi). */
export const outside = (/** @type {any} */ p) => postsOf(p.id).filter(x => x.row > +p.rows || x.col > +p.cols);
export const isNew = (/** @type {any} */ x, t = today()) => !!x.date && x.status !== 'khoe' && diffDays(x.date, t) <= NEW_DAYS;

/** Đếm trụ theo tình trạng trong một lô. */
export function counts(/** @type {string} */ plotId) {
  /** @type {Record<string, number>} */
  const c = Object.fromEntries(STATUS.map(s => [s[0], 0]));
  for (const x of postsOf(plotId)) if (x.status in c) c[x.status]++;
  return c;
}

/** Việc chưa làm, gần nhất trước. */
export const openJobs = () => (S.posts || []).filter(x => x.job && !x.jobDone)
  .sort((a, b) => String(a.plotId).localeCompare(String(b.plotId)) || a.row - b.row || a.col - b.col);

/** Gộp việc chưa làm theo người, cho Hôm nay và Lịch: "Chú Năm 2, Chị Hoa 1, chưa giao 2". */
export function jobsByWorker(jobs = openJobs()) {
  /** @type {Map<string, number>} */
  const m = new Map();
  for (const x of jobs) m.set(x.workerId || '', (m.get(x.workerId || '') || 0) + 1);
  return [...m].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1)).map(([w, n]) => `${w ? byId('workers', w)?.name || 'Người làm' : 'chưa giao'} ${n}`).join(', ');
}

/**
 * Ghi một trụ. patch là phần người dùng vừa sửa. Đổi tình trạng hay ghi chú thì thêm một dòng vào lịch sử.
 * @param {any} plot
 * @param {number} row
 * @param {number} col
 * @param {any} patch
 */
export async function savePost(plot, row, col, patch) {
  const id = postId(plot.id, row, col);
  const old = byId('posts', id);
  /** @type {any} */
  const x = { id, plotId: plot.id, row, col, status: '', note: '', date: today(), photoIds: [], job: '', workerId: '', jobDone: false, log: [], ...(old || {}), ...patch };
  x.log = [...(old?.log || [])];
  if (!old || old.status !== x.status || old.note !== x.note) {
    if (x.status || x.note) x.log.push({ date: x.date, status: x.status, note: x.note });
  }
  if (x.log.length > LOG_MAX) x.log = x.log.slice(-LOG_MAX);
  return save('posts', x);
}

/** Xoá ghi chép một trụ cùng ảnh của nó. @param {any} x */
export async function removePost(x) {
  for (const p of x.photoIds || []) await db.del('photos', p);
  await remove('posts', x.id);
}

/** Xoá hết trụ đã ghi của một lô (khi xoá lô). */
export async function removePlotPosts(/** @type {string} */ plotId) {
  for (const x of postsOf(plotId)) await removePost(x);
}

/**
 * Danh sách việc theo trụ để gửi cho người làm qua Zalo, tin nhắn: nhóm theo người, rồi theo lô.
 * @param {any[]} jobs
 */
export function jobsText(jobs = openJobs()) {
  /** @type {Map<string, any[]>} */
  const byWorker = new Map();
  for (const x of jobs) {
    const k = x.workerId || '';
    if (!byWorker.has(k)) byWorker.set(k, []);
    byWorker.get(k)?.push(x);
  }
  const parts = [];
  for (const [wid, list] of [...byWorker].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1))) {
    const who = wid ? byId('workers', wid)?.name || 'Người làm' : 'Chưa giao cho ai';
    const lines = [`${who}:`];
    let lastPlot = '';
    for (const x of list) {
      const p = byId('plots', x.plotId);
      if (x.plotId !== lastPlot) {
        lastPlot = x.plotId;
        lines.push(`${p?.name || 'Lô'}${p?.rowStart ? ` (hàng 1 ở ${p.rowStart})` : ''}`);
      }
      lines.push(`- ${postName(x, p?.crop)}: ${x.job}${x.note ? ` (${x.note})` : ''}`);
    }
    parts.push(lines.join('\n'));
  }
  return parts.join('\n\n');
}
