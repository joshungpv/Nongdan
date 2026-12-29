// Sao lưu ra file: cách giữ sổ dễ nhất cho người không dùng tài khoản hay Google Sheets.
// Ghi lại lần tải file gần nhất để Hôm nay nhắc mỗi tháng.
import { S, DATA, setSettings, lastChange } from './store.js';
import * as db from './db.js';
import { snapshot } from './backup.js';
import { today, fmtDate } from './util.js';
import { toast } from './ui.js';

const MONTH = 30 * 864e5;
const dateOf = t => fmtDate(new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10));

// Ảnh không vào file sao lưu (file sẽ quá nặng để gửi Zalo), nên nói rõ có bao nhiêu ảnh chỉ nằm trên máy này.
// Dùng thử 29/12/2026, sổ 5 vụ: 29 ảnh mất khi mở sổ ở máy mới mà không có lời nào.
/** Mã các ảnh đang gắn vào sổ (ca làm, trụ, mặt hàng, lần nhập hàng...) */
export function photoIds() {
  const ids = new Set();
  for (const s of DATA) for (const r of /** @type {any[]} */ (S[s] || [])) for (const id of r.photoIds || []) ids.add(id);
  return [...ids];
}
/** Ảnh gắn trong sổ mà máy này không có (sổ mở từ file sao lưu hay Google Sheets) */
export async function missingPhotos() {
  let n = 0;
  for (const id of photoIds()) if (!(await db.get('photos', id))) n++;
  return n;
}
/** Dòng ở Cài đặt: bao nhiêu ảnh chỉ nằm trên máy này */
export const photoLine = () => { const n = photoIds().length; return n ? `Sổ có ${n} ảnh chỉ nằm trên máy này: không có trong file sao lưu, đổi máy sẽ không mang theo. Ảnh quan trọng (hoá đơn, giấy tờ) nên lưu thêm vào máy hay Zalo.` : ''; };
/** Sau khi mở file sao lưu: báo ảnh không mang theo được */
export async function restoredToast() {
  const n = await missingPhotos();
  toast(n ? `Đã mở file sao lưu. ${n} ảnh không có trong file nên không hiện ở máy này.` : 'Đã mở file sao lưu');
}

/** Tải file sao lưu (trừ ảnh) về máy */
export async function downloadBackup() {
  const blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `nongdan-${today()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  await setSettings({ fileBackupAt: Date.now() });
  const n = photoIds().length;
  toast(`Đang tải file sao lưu${n ? ` (không kèm ${n} ảnh, ảnh chỉ nằm trên máy này)` : ''}. Cất vào Zalo hay Drive cho chắc. Nếu không thấy file, vào Cài đặt bấm "Chép dữ liệu".`);
}

/** Chép dữ liệu để dán vào Zalo, ghi chú (khi máy không cho tải file) */
export async function copyBackup() {
  try { await navigator.clipboard.writeText(JSON.stringify(snapshot())); await setSettings({ fileBackupAt: Date.now() }); toast('Đã chép. Dán vào Zalo, ghi chú hoặc email để cất.'); }
  catch (err) { toast('Máy không cho chép'); }
}

/** Dòng "lần sao lưu gần nhất" */
export const fileBackupLine = () => S.settings.fileBackupAt ? `Lần sao lưu ra file gần nhất: ${dateOf(S.settings.fileBackupAt)}.` : 'Chưa sao lưu ra file lần nào.';

/** Nên nhắc sao lưu: có sổ, chưa sao lưu lần nào, hoặc đã hơn một tháng và có thay đổi từ lần trước */
export function backupDue(now = Date.now()) {
  if (!S.plots.length && !S.shifts.length && !S.items.length) return false;
  const at = S.settings.fileBackupAt || 0;
  if (!at) return true;
  return now - at > MONTH && lastChange() > at;
}

/** Đã tải file sao lưu và chưa tới lúc nhắc lại: nút Đồng bộ trên đầu không cần chấm cam */
export const recentFileBackup = (now = Date.now()) => !!S.settings.fileBackupAt && !backupDue(now);
