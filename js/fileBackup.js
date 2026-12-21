// Sao lưu ra file: cách giữ sổ dễ nhất cho người không dùng tài khoản hay Google Sheets.
// Ghi lại lần tải file gần nhất để Hôm nay nhắc mỗi tháng.
import { S, setSettings, lastChange } from './store.js';
import { snapshot } from './backup.js';
import { today, fmtDate } from './util.js';
import { toast } from './ui.js';

const MONTH = 30 * 864e5;
const dateOf = t => fmtDate(new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 10));

/** Tải file sao lưu (trừ ảnh) về máy */
export async function downloadBackup() {
  const blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `nongdan-${today()}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  await setSettings({ fileBackupAt: Date.now() });
  toast('Đang tải file sao lưu. Cất vào Zalo hay Drive cho chắc. Nếu không thấy file, vào Cài đặt bấm "Chép dữ liệu".');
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
