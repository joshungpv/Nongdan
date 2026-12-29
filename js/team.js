// @ts-check
// Chế độ nhóm: gửi số liệu đã chọn lên Google Sheet chung của trưởng nhóm (apps-script/Nhom.gs),
// nhận về số liệu gộp của cả nhóm. Không gửi tên lô, tên người làm, đại lý, nợ hay ghi chú.
import { S, setSettings, byId, cropName, laborTotal, CROPS } from './store.js';
import { uid, today, addDays, sum } from './util.js';
import { scrub } from './groups.js';

export const KIND_NAME = { phan: 'Phân bón', thuoc: 'Thuốc BVTV', vattu: 'Vật tư' };
export const PROBLEMS = ['Sâu', 'Rệp', 'Bệnh nấm', 'Thối rễ', 'Vàng lá', 'Rụng trái', 'Thiếu nước', 'Khác'];
export const LEVELS = ['Nhẹ', 'Vừa', 'Nặng'];

/** @returns {any} */
export const team = () => S.settings.team || null;

// Lời đồng ý gửi số liệu cho nhóm. Đổi nội dung lời đồng ý thì tăng số này để các nhà đồng ý lại.
export const CONSENT_VER = 1;
export const hasConsent = () => { const t = team(); return !!(t && t.consentAt && t.consentVer === CONSENT_VER); };
export async function giveConsent() {
  await setSettings({ team: { ...team(), consentAt: Date.now(), consentVer: CONSENT_VER } });
}

// Chỉ nhận đường dẫn ứng dụng web của Google Apps Script, để số liệu không đi tới nơi khác
export function cleanUrl(u) {
  const s = String(u || '').trim();
  return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{10,}\/exec$/.test(s) ? s : '';
}

// Đọc lời mời dán từ Zalo: đường dẫn /exec và mã nhóm
export function parseInvite(text) {
  const s = String(text || '');
  const m = s.match(/https:\/\/script\.google\.com\/macros\/s\/[\w-]{10,}\/exec/);
  const c = s.match(/mã(?: nhóm)?\s*[:：]\s*(\S{6,})/i);
  const n = s.match(/vào nhóm\s+["“]([^"”\n]{1,60})["”]/i);
  return { url: m ? m[0] : '', code: c ? c[1] : '', name: n ? n[1] : '' };
}

export const inviteText = t => `Mời bạn vào nhóm "${t.groupName || 'nông dân'}" trên Nongdan để cùng xem giá vật tư, chi phí mỗi cây và báo sâu bệnh trong nhóm.
1. Mở https://joshungpv.github.io/Nongdan/ và vào mục Nhóm.
2. Bấm Vào nhóm rồi dán cả tin nhắn này.
Đường dẫn: ${t.url}
Mã nhóm: ${t.code}`;

// Các loại cây nhà này đang trồng (theo lô)
export const myCrops = () => [...new Set(S.plots.map(p => p.crop || 'khac'))];

// ---------- Phần gửi đi ----------

// Giá một đơn vị của mỗi món đã mua trong 6 tháng, mỗi món lấy tháng mua gần nhất
export function buildPrices(days = 180) {
  const from = addDays(today(), -days);
  /** @type {Record<string, any>} */
  const last = {};
  for (const m of S.moves) {
    if (m.kind !== 'buy' || !m.date || m.date < from || !(+m.qty > 0) || !(+m.price > 0)) continue;
    const it = byId('items', m.itemId);
    if (!it || !String(it.name || '').trim()) continue;
    const cur = last[it.id];
    if (cur && cur.date >= m.date) continue;
    // Món đã gộp với tên của nhóm (js/views/teamMatch.js): gửi tên của nhóm, đổi đơn vị (VD 1 bao = 50 kg)
    const q = it.quyDoi && +it.quyDoi.so > 0 ? it.quyDoi : null;
    last[it.id] = { date: m.date, row: { mon: String(it.tenNhom || it.name).trim(), loai: KIND_NAME[it.kind] || 'Vật tư', dvt: String(q ? q.dvt : it.unit || '').trim(), gia: Math.round(+m.price / +m.qty / (q ? +q.so : 1)), thang: m.date.slice(0, 7), itemId: it.id } };
  }
  return Object.values(last).map(x => x.row).sort((a, b) => a.mon.localeCompare(b.mon, 'vi'));
}

// Chi phí 12 tháng theo loại cây trồng, kèm số cây, để nhóm tính chi phí mỗi cây.
// Ca làm có lô thì chia đều cho các lô đó; ca không chọn lô thì chia theo số cây của cả vườn.
export function buildCosts(days = 365) {
  const to = today(), from = addDays(to, -days);
  const trees = p => +p.trees || 0;
  const allTrees = sum(S.plots, trees);
  /** @type {Record<string, any>} */
  const byCrop = {};
  const row = crop => byCrop[crop] = byCrop[crop] || { cay: cropName(crop), socay: 0, phan: 0, thuoc: 0, vattu: 0, cong: 0, khac: 0, tong: 0, tu: from, den: to };
  for (const p of S.plots) row(p.crop || 'khac').socay += trees(p);
  const kindOf = id => byId('items', id)?.kind || 'vattu';
  for (const s of S.shifts) {
    if (s.date < from || s.date > to) continue;
    const c = { phan: 0, thuoc: 0, vattu: 0, cong: laborTotal(s), khac: +s.other || 0 };
    for (const l of s.materials || []) c[kindOf(l.itemId)] += +l.cost || 0;
    const plots = (s.plotIds || []).map(id => byId('plots', id)).filter(Boolean);
    /** @type {[any, number][]} */
    const shares = plots.length ? plots.map(p => [p, 1 / plots.length])
      : allTrees ? S.plots.map(p => [p, trees(p) / allTrees]) : [];
    for (const [p, k] of shares) {
      const r = row(p.crop || 'khac');
      for (const key of ['phan', 'thuoc', 'vattu', 'cong', 'khac']) r[key] += c[key] * k;
    }
  }
  return Object.values(byCrop).map(r => {
    for (const key of ['phan', 'thuoc', 'vattu', 'cong', 'khac']) r[key] = Math.round(r[key]);
    r.tong = r.phan + r.thuoc + r.vattu + r.cong + r.khac;
    return r;
  }).filter(r => r.socay > 0 && r.tong > 0);
}

export function memberInfo() {
  const t = team();
  return { id: t.memberId, name: t.alias, area: t.area || '', crops: myCrops().map(c => cropName(c)), consent: t.consentAt ? { at: new Date(t.consentAt).toISOString(), ver: t.consentVer } : null };
}

// Báo sâu bệnh: chữ người dùng gõ được bỏ tên lô, người, số điện thoại, số tiền
export function buildAlert(a) {
  return { cay: CROPS[a.crop] ? cropName(a.crop) : String(a.crop || ''), vande: String(a.problem || ''), muc: String(a.level || ''), khuvuc: String(a.area || team()?.area || ''), ghichu: scrub(String(a.note || '').trim()).slice(0, 300) };
}

// ---------- Nói chuyện với bảng tính của nhóm ----------

async function call(body) {
  const t = team();
  if (!t || !cleanUrl(t.url)) throw new Error('Chưa vào nhóm');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Đang mất mạng');
  const r = await fetch(t.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ code: t.code, member: memberInfo(), ...body }) });
  return answer(r);
}
async function answer(r) {
  let o;
  try { o = await r.json(); } catch (e) { throw new Error('Bảng tính nhóm trả lời lạ. Trưởng nhóm kiểm tra lại cách cài.', { cause: e }); }
  if (!o || !o.ok) throw new Error(o && o.error || 'Bảng tính nhóm không nhận');
  return o;
}
async function keep(o) {
  if (o.summary) await setSettings({ team: { ...team(), summary: o.summary, summaryAt: Date.now(), groupName: o.summary.ten || team().groupName } });
  return o.summary;
}

export async function fetchSummary() {
  const t = team();
  if (!t) throw new Error('Chưa vào nhóm');
  const r = await fetch(t.url + '?code=' + encodeURIComponent(t.code));
  return keep(await answer(r));
}

// Vào nhóm: kiểm tra đường dẫn và mã bằng cách xin số liệu gộp
export async function joinTeam({ url, code, alias, area, agree }) {
  if (agree !== true) throw new Error('Cần đánh dấu ô Tôi đồng ý trước khi vào nhóm');
  const u = cleanUrl(url);
  if (!u) throw new Error('Đường dẫn phải là ứng dụng web của Google Apps Script, dạng https://script.google.com/macros/s/…/exec');
  if (String(code || '').trim().length < 6) throw new Error('Mã nhóm có ít nhất 6 ký tự');
  if (!String(alias || '').trim()) throw new Error('Nhập tên hiển thị trong nhóm');
  const old = team();
  // Sổ mở từ file sao lưu từng ở nhóm: dùng lại mã nhà cũ để nhóm không tính thành nhà mới
  const back = S.settings.teamRejoin?.memberId;
  await setSettings({ team: { url: u, code: String(code).trim(), alias: String(alias).trim().slice(0, 40), area: String(area || '').trim().slice(0, 60), memberId: old?.memberId || back || (uid() + uid()).replace(/[^a-z0-9]/g, ''), joinedAt: Date.now(), consentAt: Date.now(), consentVer: CONSENT_VER } });
  try { const sm = await fetchSummary(); await setSettings({ teamRejoin: null }); return sm; } catch (e) { await setSettings({ team: old || null }); throw e; }
}

const needConsent = () => { if (!hasConsent()) throw new Error('Cần đánh dấu ô Tôi đồng ý trước khi gửi'); };

export async function sendParts(parts) {
  needConsent();
  const o = await call({ action: 'send', parts });
  await setSettings({ team: { ...team(), lastSent: Date.now(), sentParts: Object.keys(parts) } });
  return keep(o);
}
export async function sendAlert(a) { needConsent(); return keep(await call({ action: 'alert', alert: buildAlert(a) })); }

// Rời nhóm: xin bảng tính xoá mọi dòng của nhà này, rồi quên nhóm trên máy
export async function leaveTeam(force = false) {
  try { await call({ action: 'leave' }); } catch (e) { if (!force) throw e; }
  await setSettings({ team: null });
}
