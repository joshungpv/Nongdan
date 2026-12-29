// @ts-check
// Sao lưu: ra file JSON, hoặc vào Google Sheets của chính người dùng (qua Apps Script họ tự đặt)
import * as db from './db.js';
import { S, DATA, load, emit, setSettings, markChanged, lastChange, onDataChange } from './store.js';
import { SCHEMA, upgrade } from './migrate.js';
import { restoreQuestion, keepOld, undoNow, dropUndo } from './restoreSafe.js';

// Phần nhóm chỉ để nhận lại nhà mình khi vào lại nhóm ở máy khác: tên nhóm, tên hiển thị, mã nhà.
// Không mang đường dẫn và mã nhóm: ai cầm file sao lưu (gửi nhầm, máy bị mượn) cũng không vào được nhóm.
// Dùng thử 29/12/2026 (tổ 5 nhà): file sao lưu có đủ đường dẫn, mã nhóm và mã nhà, mở là gửi số liệu đứng tên nhà đó.
const rejoinOf = t => t && t.memberId ? { memberId: t.memberId, alias: t.alias || '', area: t.area || '', groupName: t.groupName || t.summary?.ten || '' } : null;

export function snapshot() {
  const stores = {};
  for (const s of DATA) stores[s] = S[s];
  const { weather, sheetKey, team, teamRejoin, ...settings } = S.settings;
  return { app: 'nongdan', version: SCHEMA, at: new Date().toISOString(), settings: { ...settings, teamRejoin: rejoinOf(team) || teamRejoin || null }, stores };
}

export async function restore(o, fromSheet = false) {
  if (!o || o.app !== 'nongdan' || !o.stores) throw new Error('File không phải bản sao lưu của Nongdan');
  // Nâng file cũ lên bản dữ liệu hiện tại trước khi xoá gì trên máy; file từ bản app mới hơn thì dừng ở đây
  const up = upgrade(o, DATA);
  for (const s of DATA) { await db.clear(s); await db.putMany(s, up.stores[s]); }
  const keep = { sheetUrl: S.settings.sheetUrl, sheetKey: S.settings.sheetKey, weather: S.settings.weather };
  // Nhóm là của máy này: máy đang ở nhóm thì giữ nguyên, không nhận nhóm trong file (file có thể của nhà khác).
  // Máy chưa ở nhóm thì chỉ ghi nhớ để vào lại nhóm bằng lời mời, không tự vào (file cũ còn đường dẫn, mã nhóm cũng vậy).
  const own = S.settings.team || null;
  const theirs = rejoinOf(o.settings?.team) || o.settings?.teamRejoin || null;
  Object.assign(keep, { team: own, teamRejoin: own ? null : theirs });
  await db.put('meta', { ...S.settings, ...(o.settings || {}), ...keep, schema: SCHEMA, id: 'settings' });
  await load();
  if (fromSheet) { markChanged(0); await setSettings({ lastBackup: Date.now() }); }
  else markChanged();
  emit();
}

// Mở file sao lưu .json: hỏi lại rồi thay toàn bộ dữ liệu trên máy. Trả về true khi đã nạp.
export async function importFile(f, ask) {
  let o;
  try { o = JSON.parse(await f.text()); } catch (e) { throw new Error('File không đọc được. Hãy chọn file nongdan-….json', { cause: e }); }
  if (!o || o.app !== 'nongdan' || !o.stores) throw new Error('File không phải bản sao lưu của Nongdan');
  upgrade(o, DATA); // báo ngay nếu file từ bản app mới hơn, trước khi hỏi thay dữ liệu
  // Hỏi rõ file là sổ của vườn nào so với sổ trên máy; có sổ thật thì giữ lại để lấy lại được (js/restoreSafe.js)
  const q = restoreQuestion(o);
  if (!await ask(q.msg, q.ok)) return false;
  if (q.keep) await keepOld(snapshot(), o.settings?.gardenName);
  await restore(o);
  return true;
}

// Lấy lại sổ cũ đã giữ khi mở file sao lưu. Trả về tên vườn đã lấy lại, hoặc '' khi không còn giữ.
export async function undoOpen() {
  const r = undoNow();
  if (!r) return '';
  await restore(r.data);
  await dropUndo();
  return r.oldGarden;
}

let busy = null;
export function toSheets() {
  if (!busy) busy = pushNow().finally(() => { busy = null; });
  return busy;
}
async function pushNow() {
  const { sheetUrl, sheetKey } = S.settings;
  if (!sheetUrl) throw new Error('Chưa dán đường dẫn Google Sheets');
  const t0 = Date.now();
  const r = await fetch(sheetUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: sheetKey, ...snapshot() }) });
  const j = await readJson(r);
  if (!j.ok) throw new Error(j.error || 'Google Sheets báo lỗi');
  await setSettings({ lastBackup: t0 });
}

export async function fromSheets() {
  const { sheetUrl, sheetKey } = S.settings;
  if (!sheetUrl) throw new Error('Chưa dán đường dẫn Google Sheets');
  const r = await fetch(sheetUrl + (sheetUrl.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(sheetKey || ''));
  const j = await readJson(r);
  if (!j.ok) throw new Error(j.error || 'Google Sheets báo lỗi');
  if (!j.data) throw new Error('Trên Sheets chưa có bản sao lưu nào');
  return j.data;
}

// Mã bí mật tự tạo cho bảng tính: 24 ký tự ngẫu nhiên, bà con không phải nghĩ ra
export function newKey() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(b, n => abc[n % abc.length]).join('');
}

// Địa chỉ app này (không kèm #), để bảng tính ghi link mở nhanh cho máy mới
export const appUrl = () => location.origin + location.pathname;

// Kiểm kết nối mà không gửi dữ liệu. Bảng tính mới sẽ nhận mã của máy này.
// Trả về { hasBackup }. Bảng tính chạy mã cũ trả cả bản sao lưu: vẫn hiểu là có bản sao lưu.
export async function hello(url, key) {
  const q = 'key=' + encodeURIComponent(key) + '&hello=1&app=' + encodeURIComponent(appUrl());
  const r = await fetch(url + (url.includes('?') ? '&' : '?') + q);
  const j = await readJson(r);
  if (!j.ok) throw new Error(j.error || 'Google Sheets báo lỗi');
  return { hasBackup: !!(j.hasBackup || j.data), old: !j.hello };
}

async function readJson(r) {
  try { return await r.json(); }
  catch (e) { throw new Error('Đường dẫn chưa đúng, hoặc ứng dụng web chưa cho "Bất kỳ ai" truy cập', { cause: e }); }
}

// Còn thay đổi nào trên máy chưa đưa lên Sheets không
export const pending = () => lastChange() > (S.settings.lastBackup || 0);

// Tình trạng đồng bộ để hiện trên nút: off (chưa cài), pending (có thay đổi chưa đẩy), ok
export function syncState() {
  if (!S.settings.sheetUrl) return 'off';
  return pending() ? 'pending' : 'ok';
}

// Tự đồng bộ: khi bật, đẩy lên Sheets khoảng 1 phút sau lần sửa cuối, và khi mở app hay có mạng lại
let timer = null;
export async function autoBackup() {
  const s = S.settings;
  if (!s.autoBackup || !s.sheetUrl || !navigator.onLine || s.sample || !pending()) return;
  try { await toSheets(); } catch (e) { /* thử lại lần sau */ }
}
onDataChange(() => {
  clearTimeout(timer);
  if (S.settings.autoBackup && S.settings.sheetUrl) timer = setTimeout(autoBackup, 60e3);
});
