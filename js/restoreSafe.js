// @ts-check
// Mở file sao lưu an toàn: nói rõ file là sổ của vườn nào so với sổ đang có trên máy,
// và giữ sổ cũ trên máy 30 ngày để lấy lại được nếu lỡ mở nhầm.
// Dùng thử 29/12/2026 (tổ 5 nhà, không đăng nhập): anh Tư lỡ gửi file sao lưu vào nhóm Zalo của tổ,
// cô Lan bấm mở, hộp hỏi chỉ ghi "Thay toàn bộ dữ liệu…", bấm Thay là mất sạch sổ sầu riêng của cô.
import * as db from './db.js';
import { S, emit } from './store.js';
import { fmtDate } from './util.js';

const KEY = 'undoRestore';
export const KEEP_DAYS = 30;
const DAY = 864e5;
const DEF = 'Vườn nhà mình';
const norm = s => String(s || '').toLocaleLowerCase('vi').normalize('NFC').replace(/\s+/g, ' ').trim();
const localDay = t => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

/** Sổ trong file: tên vườn, ngày lưu, số lô, số ca làm */
export function fileInfo(o) {
  const n = s => (o?.stores?.[s] || []).length;
  const t = Date.parse(o?.at || '');
  return { garden: String(o?.settings?.gardenName || DEF), day: isNaN(t) ? '' : fmtDate(localDay(t)), plots: n('plots'), shifts: n('shifts'), sample: !!o?.settings?.sample };
}
/** Sổ đang có trên máy */
export function deviceInfo() {
  const empty = !S.plots.length && !S.shifts.length && !S.items.length && !S.workers.length && !(S.sales || []).length;
  return { garden: String(S.settings.gardenName || DEF), plots: S.plots.length, shifts: S.shifts.length, sample: !!S.settings.sample, empty };
}
const what = i => `${i.plots} lô, ${i.shifts} ca làm`;

/**
 * Câu hỏi trước khi mở file. keep: có sổ thật trên máy, cần giữ lại để lấy lại được.
 * other: file là sổ của vườn khác tên với sổ trên máy (thường là mở nhầm file người khác gửi).
 */
export function restoreQuestion(o) {
  const f = fileInfo(o), d = deviceInfo();
  const from = `"${f.garden}"${f.day ? `, lưu ngày ${f.day}` : ''} (${what(f)})`;
  if (d.empty || d.sample) {
    return { keep: false, other: false, ok: 'Mở file', msg: `Mở file sao lưu của ${from}? Thay toàn bộ dữ liệu trên máy bằng file này${d.sample ? ', vườn mẫu sẽ mất' : ''}.` };
  }
  const other = norm(f.garden) !== norm(d.garden);
  const keepNote = `App giữ sổ cũ trên máy ${KEEP_DAYS} ngày, lấy lại được ở Cài đặt.`;
  if (other) {
    return { keep: true, other, ok: 'Vẫn thay', msg: `File này là sổ của ${from}, khác với sổ trên máy "${d.garden}" (${what(d)}). Nếu file do người khác gửi thì đừng mở. Thay toàn bộ dữ liệu trên máy bằng file này? ${keepNote}` };
  }
  return { keep: true, other, ok: 'Thay', msg: `Thay toàn bộ dữ liệu trên máy (${what(d)}) bằng file sao lưu ${from}? ${keepNote}` };
}

let cache = null;
db.get('meta', KEY).then(r => { cache = r || null; if (cache) emit(); }).catch(() => {});

/** Giữ sổ cũ (bản sao lưu của máy ngay trước khi mở file) để lấy lại được */
export async function keepOld(snap, fileGarden) {
  const rec = { id: KEY, at: Date.now(), oldGarden: String(S.settings.gardenName || DEF), fileGarden: String(fileGarden || DEF), data: snap, seen: false };
  await db.rawPut('meta', rec);
  cache = rec;
}
/** Sổ cũ còn giữ (chưa quá 30 ngày), hoặc null */
export function undoNow(now = Date.now()) {
  if (!cache) return null;
  if (now - cache.at > KEEP_DAYS * DAY) { dropUndo(); return null; }
  return cache;
}
export async function dropUndo() { cache = null; await db.rawDel('meta', KEY); }
/** Đã xem thẻ nhắc ở Hôm nay: thôi hiện thẻ, vẫn lấy lại được ở Cài đặt */
export async function seenUndo() { if (!cache) return; cache = { ...cache, seen: true }; await db.rawPut('meta', cache); }

const dayOf = t => fmtDate(localDay(t));
/** Dòng ở Cài đặt, thẻ ở Hôm nay */
export function undoLine(r = undoNow()) {
  if (!r) return '';
  return `Ngày ${dayOf(r.at)} máy này mở file sao lưu "${r.fileGarden}", thay sổ "${r.oldGarden}". Sổ "${r.oldGarden}" còn giữ tới ${dayOf(r.at + KEEP_DAYS * DAY)}.`;
}
/** Thẻ ở Hôm nay trong 3 ngày đầu sau khi mở file của vườn khác tên */
export const undoCardDue = (now = Date.now()) => { const r = undoNow(now); return !!r && !r.seen && r.oldGarden !== r.fileGarden && now - r.at < 3 * DAY; };
