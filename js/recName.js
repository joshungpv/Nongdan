// Tên dễ hiểu của một bản ghi, để báo bà con mục nào vừa bị hai máy sửa cùng lúc (VD "ca Bón phân 22/12, Lô đồi")
import { S, byId, taskName } from './store.js';
import { fmtDM } from './util.js';

const plotNames = (/** @type {string[]|undefined} */ ids) => (ids || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'cả vườn';
const KIND = { thu: 'lần thu hoạch', phoi: 'lần phơi', ban: 'lần bán', tra: 'lần người mua trả' };

/** @param {string} store @param {any} r bản ghi (có thể null) */
export function recName(store, r) {
  if (!r) return { plots: 'một lô', shifts: 'một ca làm', items: 'một mặt hàng', workers: 'một người làm' }[store] || 'một mục';
  switch (store) {
    case 'shifts': return `ca ${taskName(r.type)} ${fmtDM(r.date)}, ${plotNames(r.plotIds)}`;
    case 'plots': return `lô ${r.name || ''}`.trim();
    case 'items': return `mặt hàng ${r.name || ''}`.trim();
    case 'workers': return `người làm ${r.name || ''}`.trim();
    case 'sales': return `${KIND[/** @type {keyof KIND} */ (r.kind)] || 'lần ghi thu hoạch, bán'} ${fmtDM(r.date)}`;
    case 'plans': return `việc dự kiến ${r.title || taskName(r.type)} ${fmtDM(r.date)}`;
    case 'seasons': return `vụ ${r.name || ''}`.trim();
    case 'meta': return 'tên vườn, cài đặt chung';
    default: return 'một mục trong sổ';
  }
}

/** Tên theo bản đang có trên máy */
export const recNameNow = (/** @type {string} */ store, /** @type {string} */ id) => recName(store, store === 'meta' ? {} : (/** @type {any} */ (S)[store] || []).find((/** @type {any} */ x) => x.id === id));
