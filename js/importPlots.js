// @ts-check
// Lô khi nhập từ file: tìm lô theo tên, đoán cây trồng cho lô mới, và nhập trang danh sách lô
// (tên lô, cây trồng, số trụ, số hàng, số trụ mỗi hàng, năm trồng, diện tích).
import { S, byId, save, mainCrop } from './store.js';
import { fold, txt, num, isTotalRow } from './importRead.js';

/** Lô có tên này (không dấu, "Lô A" và "A" là một) */
export function findPlot(name) {
  const f = fold(name);
  if (!f) return null;
  return S.plots.find(p => fold(p.name) === f || fold(p.name) === 'lo ' + f || 'lo ' + fold(p.name) === f) || null;
}

/** "Tiêu", "hồ tiêu", "cà phê"… thành mã cây trồng; không rõ thì '' */
export function cropOf(v) {
  const s = ' ' + fold(v) + ' ';
  if (/ (ho )?tieu /.test(s)) return 'tieu';
  if (/ ca phe /.test(s)) return 'ca_phe';
  if (/ sau rieng /.test(s)) return 'sau_rieng';
  return /\S/.test(s) ? 'khac' : '';
}

// "tiêu" mà không phải "chi tiêu", "mục tiêu", "tiêu thụ", "tiêu chuẩn"
const TIEU = /(^|\s)tieu(\s|$)/, NOT_TIEU = /(chi|muc) tieu|tieu (thu|chuan|de|diem|bieu|hao)/;
/**
 * Đoán cây trồng của lô mới theo chữ trong file (tên trang, các ô chữ): "Hái tiêu", "Sổ vườn tiêu" là tiêu.
 * Không đoán được thì lấy cây chính trong vườn, vườn trống thì "Cây khác".
 * @param {{ name: string, rows: any[][] }[]} sheets
 */
export function guessCrop(sheets) {
  const n = { tieu: 0, ca_phe: 0, sau_rieng: 0 };
  for (const sh of sheets || []) {
    for (const t of [sh.name, ...sh.rows.slice(0, 400).flat()]) {
      if (typeof t !== 'string' || !t.trim()) continue;
      const s = fold(t);
      if (TIEU.test(s) && !NOT_TIEU.test(s)) n.tieu++;
      if (/ca phe/.test(s)) n.ca_phe++;
      if (/sau rieng/.test(s)) n.sau_rieng++;
    }
  }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : (mainCrop() || 'khac');
}

const whole = v => { const x = Math.round(num(v)); return x > 0 ? x : ''; };
const yearOf = v => { const m = String(v ?? '').match(/(19|20)\d\d/); return m ? m[0] : ''; };
const areaOf = v => typeof v === 'number' ? `${String(v).replace('.', ',')} ha` : txt(v);

/**
 * Xem trước trang danh sách lô: lô chưa có thì tạo, lô đã có thì chỉ điền phần còn trống (không ghi đè số đã nhập tay).
 * @param {any[][]} rows @param {number} headerRow @param {Record<string, number>} map @param {{ crop?: string }} [opts]
 */
export function previewPlots(rows, headerRow, map, opts = {}) {
  const get = (r, k) => (k in map && map[k] >= 0) ? r[map[k]] ?? '' : '';
  /** @type {any} */
  const out = { kind: 'plots', groups: [], skipped: [], rows: 0, newItems: new Map(), newPlots: new Map(), filePlots: new Map(), newWorkers: new Map(), newDealers: new Map(), total: 0, dups: 0, negStock: [], opts };
  const seen = new Set();
  for (let i = headerRow + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    if (!r.some(c => String(c ?? '').trim())) continue;
    const name = txt(get(r, 'name'));
    if (!name || isTotalRow(r)) { out.skipped.push({ line: i + 1, why: name ? 'dòng tổng' : 'không có tên lô' }); continue; }
    if (seen.has(fold(name))) { out.skipped.push({ line: i + 1, why: `lô "${name}" ghi hai lần` }); continue; }
    seen.add(fold(name));
    out.rows++;
    /** @type {any} */
    const f = { crop: cropOf(get(r, 'crop')), trees: whole(get(r, 'trees')), rows: whole(get(r, 'rows')), cols: whole(get(r, 'cols')),
      year: yearOf(get(r, 'year')), area: areaOf(get(r, 'area')) };
    if (!f.trees && f.rows && f.cols) f.trees = f.rows * f.cols;
    const p = findPlot(name);
    if (!p) {
      out.newPlots.set(fold(name), name);
      out.groups.push({ name, ...f, crop: f.crop || opts.crop || mainCrop() || 'khac', note: txt(get(r, 'note')), total: 0 });
      continue;
    }
    // Lô đã có: điền phần trống; cây trồng chỉ đổi khi đang là "Cây khác"
    const fill = {};
    for (const k of ['trees', 'rows', 'cols', 'year', 'area']) if (f[k] && !p[k]) fill[k] = f[k];
    if (f.crop && f.crop !== 'khac' && (!p.crop || p.crop === 'khac')) fill.crop = f.crop;
    out.groups.push({ name: p.name, plotId: p.id, ...fill, fill, dup: !Object.keys(fill).length, total: 0 });
  }
  out.dups = out.groups.filter(g => g.dup).length;
  return out;
}

/** Nhập: make(store, tên, phần thêm) tạo lô mới ghi vào lần nhập; lô đã có thì ghi lại số cũ để huỷ được */
export async function commitPlots(groups, imp, make) {
  imp.filled = [];
  for (const g of groups) {
    if (!g.plotId) { await make('plots', g.name, { crop: g.crop, trees: g.trees, rows: g.rows, cols: g.cols, year: g.year, area: g.area }); continue; }
    const p = byId('plots', g.plotId);
    if (!p) continue;
    imp.filled.push({ id: p.id, old: Object.fromEntries(Object.keys(g.fill).map(k => [k, p[k] ?? ''])) });
    await save('plots', { ...p, ...g.fill });
  }
}

/** Huỷ lần nhập trang lô: trả lại số cũ cho lô đã có */
export async function undoFilled(imp) {
  for (const f of imp.filled || []) { const p = byId('plots', f.id); if (p) await save('plots', { ...p, ...f.old }); }
}

/** Lô tạo lúc nhập file mà chưa có số trụ (số cây): để nhắc nhập ngay */
export const plotsNeedTrees = () => S.plots.filter(p => p.importId && !(+p.trees > 0));
