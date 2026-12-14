// Sao lưu: ra file JSON, hoặc vào Google Sheets của chính người dùng (qua Apps Script họ tự đặt)
import * as db from './db.js';
import { S, DATA, load, emit, setSettings } from './store.js';

export function snapshot() {
  const stores = {};
  for (const s of DATA) stores[s] = S[s];
  const { weather, sheetKey, ...settings } = S.settings;
  return { app: 'nongdan', version: 1, at: new Date().toISOString(), settings, stores };
}

export async function restore(o) {
  if (!o || o.app !== 'nongdan' || !o.stores) throw new Error('File không phải bản sao lưu của Nongdan');
  for (const s of DATA) { await db.clear(s); await db.putMany(s, Array.isArray(o.stores[s]) ? o.stores[s] : []); }
  const keep = { sheetUrl: S.settings.sheetUrl, sheetKey: S.settings.sheetKey, weather: S.settings.weather };
  await db.put('meta', { ...S.settings, ...(o.settings || {}), ...keep, id: 'settings' });
  await load();
  emit();
}

export async function toSheets() {
  const { sheetUrl, sheetKey } = S.settings;
  if (!sheetUrl) throw new Error('Chưa dán đường dẫn Google Sheets');
  const r = await fetch(sheetUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: sheetKey, ...snapshot() }) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Google Sheets báo lỗi');
  await setSettings({ lastBackup: Date.now() });
}

export async function fromSheets() {
  const { sheetUrl, sheetKey } = S.settings;
  if (!sheetUrl) throw new Error('Chưa dán đường dẫn Google Sheets');
  const r = await fetch(sheetUrl + (sheetUrl.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(sheetKey || ''));
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || 'Google Sheets báo lỗi');
  return j.data;
}

// Tự sao lưu mỗi ngày một lần khi mở app và có mạng
export async function autoBackup() {
  const s = S.settings;
  if (!s.autoBackup || !s.sheetUrl || !navigator.onLine) return;
  if (Date.now() - (s.lastBackup || 0) < 20 * 36e5) return;
  try { await toSheets(); } catch (e) { /* thử lại lần mở sau */ }
}
