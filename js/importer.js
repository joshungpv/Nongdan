// @ts-check
// Nhập dữ liệu từ bảng tính (Excel, CSV, Google Sheets, chữ dán): ghép cột, đọc ngày và tiền kiểu Việt Nam,
// xem trước, nhập một lần và huỷ được cả lần nhập.
import { S, TASKS, byId, save, remove, quietly, saveShift, deleteShift, savePurchase, deletePurchase, itemAvg, setSettings, taskName } from './store.js';
import { uid, today } from './util.js';

export const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// ---------- Kiểu dữ liệu nhập được và các cột của từng kiểu ----------
// pats: tên cột hay gặp (viết không dấu). Trùng hẳn được điểm cao nhất.
export const KINDS = {
  shift: {
    name: 'Ca làm', hint: 'Mỗi dòng là một việc trong ngày. Các dòng cùng ngày, cùng việc, cùng lô gộp thành một ca làm.',
    fields: [
      { k: 'date', label: 'Ngày', need: true, pats: ['ngay', 'ngay lam', 'thoi gian', 'date', 'ngay thang'] },
      { k: 'type', label: 'Việc làm', pats: ['viec', 'cong viec', 'viec lam', 'loai viec', 'hang muc', 'noi dung cong viec'] },
      { k: 'plots', label: 'Lô', pats: ['lo', 'thua', 'khu', 'lo vuon', 'ten lo'] },
      { k: 'item', label: 'Vật tư dùng', pats: ['vat tu', 'mat hang', 'ten hang', 'phan thuoc', 'san pham', 'ten vat tu', 'phan bon', 'thuoc'] },
      { k: 'qty', label: 'Số lượng', pats: ['so luong', 'sl', 'khoi luong', 'luong'] },
      { k: 'unit', label: 'Đơn vị', pats: ['dvt', 'don vi', 'don vi tinh'] },
      { k: 'money', label: 'Tiền vật tư', pats: ['thanh tien', 'tien vat tu', 'tien phan thuoc', 'so tien', 'tien'] },
      { k: 'worker', label: 'Người làm', pats: ['nguoi lam', 'nhan cong', 'cong nhan', 'ten nguoi lam', 'ho ten'] },
      { k: 'cong', label: 'Số công', pats: ['so cong', 'cong', 'ngay cong'] },
      { k: 'rate', label: 'Giá một công', pats: ['gia cong', 'don gia cong', 'tien mot cong', 'tien 1 cong'] },
      { k: 'labor', label: 'Tiền công', pats: ['tien cong', 'thanh tien cong', 'tien nhan cong', 'cong tien'] },
      { k: 'other', label: 'Chi phí khác', pats: ['chi phi khac', 'chi khac', 'phi khac'] },
      { k: 'weather', label: 'Thời tiết', pats: ['thoi tiet'] },
      { k: 'note', label: 'Ghi chú', pats: ['ghi chu', 'dien giai', 'note'] }
    ]
  },
  buy: {
    name: 'Nhập hàng', hint: 'Mỗi dòng là một món mua vào. Các dòng cùng ngày, cùng đại lý gộp thành một lần nhập hàng.',
    fields: [
      { k: 'date', label: 'Ngày mua', need: true, pats: ['ngay', 'ngay mua', 'ngay nhap', 'thoi gian', 'date'] },
      { k: 'item', label: 'Mặt hàng', need: true, pats: ['mat hang', 'ten hang', 'vat tu', 'san pham', 'ten vat tu', 'hang hoa', 'ten'] },
      { k: 'kind', label: 'Loại (phân, thuốc, vật tư)', pats: ['loai', 'nhom', 'loai hang', 'nhom hang'] },
      { k: 'qty', label: 'Số lượng', need: true, pats: ['so luong', 'sl', 'khoi luong'] },
      { k: 'unit', label: 'Đơn vị', pats: ['dvt', 'don vi', 'don vi tinh'] },
      { k: 'price', label: 'Đơn giá', pats: ['don gia', 'gia', 'gia mua', 'gia 1'] },
      { k: 'money', label: 'Thành tiền', pats: ['thanh tien', 'so tien', 'tien', 'tong tien'] },
      { k: 'dealer', label: 'Đại lý, nơi mua', pats: ['dai ly', 'noi mua', 'cua hang', 'nha cung cap', 'ncc'] },
      { k: 'paid', label: 'Đã trả', pats: ['da tra', 'tra truoc', 'da thanh toan', 'tien tra'] },
      { k: 'note', label: 'Ghi chú', pats: ['ghi chu', 'dien giai'] }
    ]
  },
  other: {
    name: 'Chi phí khác', hint: 'Mỗi dòng là một khoản chi như dầu, điện, thuê máy. Mỗi dòng thành một khoản chi phí khác trong Nhật ký.',
    fields: [
      { k: 'date', label: 'Ngày', need: true, pats: ['ngay', 'ngay chi', 'thoi gian', 'date'] },
      { k: 'what', label: 'Khoản chi', pats: ['khoan chi', 'noi dung', 'dien giai', 'chi cho', 'muc chi', 'ten khoan'] },
      { k: 'money', label: 'Số tiền', need: true, pats: ['so tien', 'tien', 'thanh tien', 'chi phi', 'so tien chi'] },
      { k: 'plots', label: 'Lô', pats: ['lo', 'thua', 'khu'] },
      { k: 'note', label: 'Ghi chú', pats: ['ghi chu', 'note'] }
    ]
  }
};

// ---------- Đọc giá trị kiểu Việt Nam ----------
const pad = n => String(n).padStart(2, '0');
const validYmd = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : ''; };

// '05/11/2026', '5-11-26', '2026-11-05', '5/11' (năm nay), số ngày Excel. Mặc định ngày trước tháng sau.
export function parseDate(v, year = +today().slice(0, 4)) {
  if (v === '' || v == null) return '';
  if (typeof v === 'number') return v > 20000 && v < 80000 ? new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10) : '';
  const s = String(v).trim().replace(/^(ngay|ngày)\s*/i, '');
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return validYmd(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?(?:\s|$|,)/) || s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if (m) {
    let y = m[3] ? +m[3] : year;
    if (y < 100) y += 2000;
    return validYmd(y, +m[2], +m[1]);
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(+s);
  return '';
}

// '1.250.000', '1,250,000 đ', '450.000đ', '300k', '1,2tr', '1tr2', '2,5' (số lẻ). Trả NaN nếu không đọc được.
export function parseNum(v) {
  if (typeof v === 'number') return v;
  let s;
  const raw = String(v ?? '').replace(/\s+/g, '').toLowerCase();
  if (!raw) return NaN;
  let mul = 1;
  let t = raw.replace(/(vnd|vnđ|đồng|dong|đ)$/i, '');
  const trm = t.match(/^(\d+)(?:tr|triệu|trieu)(\d{1,3})$/);
  if (trm) return +trm[1] * 1e6 + +trm[2].padEnd(3, '0') * 1e3;
  if (/(tr|triệu|trieu)$/.test(t)) { mul = 1e6; t = t.replace(/(tr|triệu|trieu)$/, ''); }
  else if (/(k|nghìn|nghin|ngàn|ngan)$/.test(t)) { mul = 1e3; t = t.replace(/(k|nghìn|nghin|ngàn|ngan)$/, ''); }
  s = t;
  if (!/^-?[\d.,]+$/.test(s)) return NaN;
  const neg = s.startsWith('-'); if (neg) s = s.slice(1);
  let n;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s) && !(mul > 1)) n = +s.replace(/[.,]/g, '');
  else if (s.includes('.') && s.includes(',')) {
    const dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    n = +s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.');
  } else n = +s.replace(',', '.');
  if (!isFinite(n)) return NaN;
  return (neg ? -n : n) * mul;
}
const num = v => { const n = parseNum(v); return isFinite(n) ? n : 0; };
const money = v => Math.round(num(v));
const txt = v => String(v ?? '').trim();

// Việc làm: đoán theo chữ
export function parseTask(v) {
  const s = ' ' + fold(v) + ' ';
  if (!s.trim()) return '';
  const has = (...w) => w.some(x => s.includes(' ' + x + ' '));
  if (has('tuoi')) return 'tuoi';
  if (has('phun', 'xit', 'phun thuoc')) return 'phun';
  if (has('bon', 'bon phan', 'rai phan')) return 'bon';
  if (has('cat', 'tia', 'cat canh', 'tia canh', 'rong')) return 'cat';
  if (s.includes(' co ') || s.includes(' lam co') || s.includes(' phat co') || s.includes(' cat co') || s.includes(' xit co')) return s.includes('xit co') ? 'phun' : 'co';
  if (has('thu hoach', 'hai', 'thu trai', 'thu')) return 'thu';
  const exact = TASKS.find(t => fold(t.name) === s.trim());
  return exact ? exact.id : 'khac';
}
// Dòng tổng: có chữ tổng, cộng... và không có ngày hợp lệ
const isTotalRow = cells => cells.some(c => /^(tong|cong|sum|total|tong cong|cong don|tong so)$|^tong /.test(fold(c)));

// ---------- Tiêu đề, ghép cột ----------
export function guessHeader(rows) {
  let best = 0, bestScore = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const r = rows[i] || [];
    const texts = r.filter(c => typeof c === 'string' && c.trim() && isNaN(parseNum(c)) && !parseDate(c));
    let hits = 0;
    for (const c of texts) for (const kind of Object.values(KINDS)) if (kind.fields.some(f => f.pats.includes(fold(c)))) { hits++; break; }
    const score = hits * 10 + texts.length;
    if (texts.length >= 2 && score > bestScore) { best = i; bestScore = score; }
  }
  return best;
}

function score(header, f) {
  const h = fold(header);
  if (!h) return 0;
  let s = 0;
  for (const p of f.pats) {
    if (h === p) s = Math.max(s, 100 + p.length);
    else if (h.startsWith(p + ' ') || h.endsWith(' ' + p)) s = Math.max(s, 50 + p.length);
    else if (p.length > 3 && h.includes(p)) s = Math.max(s, 20 + p.length);
  }
  return s;
}

// map: { field: chỉ số cột } . Mỗi cột chỉ ghép một ô.
export function guessMap(headers, kind) {
  const pairs = [];
  KINDS[kind].fields.forEach(f => headers.forEach((h, i) => { const s = score(h, f); if (s) pairs.push({ k: f.k, i, s }); }));
  pairs.sort((a, b) => b.s - a.s);
  const map = {}, used = new Set();
  for (const p of pairs) if (!(p.k in map) && !used.has(p.i)) { map[p.k] = p.i; used.add(p.i); }
  return map;
}

// Đoán kiểu dữ liệu theo tiêu đề
export function guessKind(headers) {
  const hs = headers.map(fold);
  const any = (...w) => hs.some(h => w.some(x => h === x || h.includes(x)));
  if (any('dai ly', 'don gia', 'ngay mua', 'noi mua', 'nha cung cap')) return 'buy';
  if (any('cong viec', 'viec', 'nguoi lam', 'so cong', 'vat tu')) return 'shift';
  if (any('khoan chi', 'chi phi')) return 'other';
  return 'shift';
}

// ---------- Cách ghép đã lưu ----------
const sig = headers => headers.map(fold).filter(Boolean);
export const savedMaps = () => S.settings.importMaps || [];
export function findSavedMap(headers) {
  const hs = sig(headers);
  return savedMaps().find(m => Object.values(m.cols).every(c => hs.includes(c)) && m.headers.every(c => hs.includes(c))) || null;
}
export function applySaved(m, headers) {
  const hs = headers.map(fold), map = {};
  for (const [k, c] of Object.entries(m.cols)) { const i = hs.indexOf(c); if (i >= 0) map[k] = i; }
  return map;
}
export async function saveMap(name, kind, headers, map, opts) {
  const cols = Object.fromEntries(Object.entries(map).filter(([, i]) => i !== '' && i != null && i >= 0).map(([k, i]) => [k, fold(headers[i])]));
  const m = { id: uid(), name: name || KINDS[kind].name, kind, headers: sig(headers), cols, opts, at: today() };
  const rest = savedMaps().filter(x => !(x.kind === kind && JSON.stringify(x.headers) === JSON.stringify(m.headers)));
  await setSettings({ importMaps: [m, ...rest].slice(0, 20) });
  return m;
}
export async function deleteSavedMap(id) { await setSettings({ importMaps: savedMaps().filter(m => m.id !== id) }); }

// ---------- Tìm theo tên (không dấu) ----------
const findBy = (store, name) => { const f = fold(name); return f ? S[store].find(x => fold(x.name) === f) : null; };
function findPlot(name) {
  const f = fold(name);
  if (!f) return null;
  return S.plots.find(p => fold(p.name) === f || fold(p.name) === 'lo ' + f || 'lo ' + fold(p.name) === f) || null;
}
export const splitPlots = v => { const s = txt(v); if (!s || /^(ca vuon|tat ca|toan vuon)$/.test(fold(s))) return []; return s.split(/[,;/+&]|\s-\s|\bvà\b/).map(x => x.trim()).filter(Boolean); };
function guessItemKind(name, kindText, taskType) {
  const k = fold(kindText), n = fold(name);
  if (/thuoc|bvtv/.test(k)) return 'thuoc';
  if (/phan/.test(k)) return 'phan';
  if (/vat tu|dung cu|khac/.test(k)) return 'vattu';
  if (/thuoc|tru sau|tru benh|tru nam|tru co|diet|regent|confidor|anvil/.test(n)) return 'thuoc';
  if (/phan|npk|ure|kali|lan|dap|vi sinh|huu co|voi|canxi/.test(n)) return 'phan';
  if (taskType === 'phun') return 'thuoc';
  if (taskType === 'bon') return 'phan';
  return 'vattu';
}

// ---------- Xem trước: biến các dòng thành bản ghi, chưa lưu gì ----------
// opts: { useStock: trừ kho cho vật tư dùng, laborPaid: tiền công đã trả, paidAll: hàng mua đã trả đủ khi không có cột Đã trả }
export function preview(rows, headerRow, kind, map, opts = {}) {
  const get = (r, k) => (k in map && map[k] !== '' && map[k] != null && map[k] >= 0) ? r[map[k]] ?? '' : '';
  const out = { kind, groups: [], skipped: [], rows: 0, newItems: new Map(), newPlots: new Map(), newWorkers: new Map(), newDealers: new Map(), total: 0 };
  const groups = new Map();
  const year = +today().slice(0, 4);
  const notePlot = name => { if (!findPlot(name)) out.newPlots.set(fold(name), name); };
  for (let i = headerRow + 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const line = i + 1;
    const mapped = Object.keys(map).map(k => txt(get(r, k)));
    if (!mapped.some(Boolean)) { if (r.some(c => txt(c))) out.skipped.push({ line, why: 'Các cột đã chọn đều trống' }); continue; }
    const date = parseDate(get(r, 'date'), year);
    if (!date && isTotalRow(r)) { out.skipped.push({ line, why: 'Dòng tổng cộng' }); continue; }
    if (!date) { out.skipped.push({ line, why: get(r, 'date') === '' ? 'Thiếu ngày' : `Ngày "${txt(get(r, 'date'))}" chưa đọc được` }); continue; }
    if (date > '2100' || date < '1990') { out.skipped.push({ line, why: 'Ngày không hợp lý' }); continue; }
    const plots = splitPlots(get(r, 'plots'));
    if (kind === 'shift') {
      const typeText = txt(get(r, 'type'));
      const type = parseTask(typeText) || (txt(get(r, 'item')) ? 'bon' : 'khac');
      const key = [date, type, plots.map(fold).sort().join('|')].join('#');
      let g = groups.get(key);
      if (!g) { g = { date, type, typeText, plots, mats: [], labor: [], other: 0, notes: [], weather: '', lines: [] }; groups.set(key, g); out.groups.push(g); }
      g.lines.push(line);
      plots.forEach(notePlot);
      const item = txt(get(r, 'item')), qty = num(get(r, 'qty')), m = money(get(r, 'money'));
      if (item) {
        if (!qty && !m) { out.skipped.push({ line, why: `"${item}" không có số lượng, đã bỏ phần vật tư` }); }
        else {
          if (!findBy('items', item)) out.newItems.set(fold(item), { name: item, unit: txt(get(r, 'unit')), kind: guessItemKind(item, '', type) });
          g.mats.push({ name: item, qty: qty || 0, money: m, unit: txt(get(r, 'unit')) });
        }
      }
      const worker = txt(get(r, 'worker'));
      let cong = num(get(r, 'cong')), rate = money(get(r, 'rate'));
      const labor = money(get(r, 'labor'));
      if (labor && !rate) { if (!cong) cong = 1; rate = Math.round(labor / cong); }
      if (cong && rate) {
        const wname = worker || 'Công thuê';
        if (!findBy('workers', wname)) out.newWorkers.set(fold(wname), wname);
        g.labor.push({ name: wname, cong, rate });
      }
      g.other += money(get(r, 'other'));
      if (!g.weather) g.weather = txt(get(r, 'weather'));
      const note = txt(get(r, 'note'));
      if (note) g.notes.push(note);
      if (type === 'khac' && typeText && !g.notes.includes(typeText)) g.notes.unshift(typeText);
      g.total = g.mats.reduce((a, x) => a + (x.money || 0), 0) + g.labor.reduce((a, x) => a + x.cong * x.rate, 0) + g.other;
    } else if (kind === 'buy') {
      const item = txt(get(r, 'item'));
      if (!item) { out.skipped.push({ line, why: 'Thiếu tên mặt hàng' }); continue; }
      const qty = num(get(r, 'qty'));
      if (!(qty > 0)) { out.skipped.push({ line, why: `"${item}" thiếu số lượng` }); continue; }
      let m = money(get(r, 'money'));
      const price = money(get(r, 'price'));
      if (!m && price) m = Math.round(price * qty);
      const dealer = txt(get(r, 'dealer'));
      const key = date + '#' + fold(dealer);
      let g = groups.get(key);
      if (!g) { g = { date, dealer, lines: [], items: [], paid: null, notes: [] }; groups.set(key, g); out.groups.push(g); }
      g.lines.push(line);
      if (!findBy('items', item)) out.newItems.set(fold(item), { name: item, unit: txt(get(r, 'unit')), kind: guessItemKind(item, get(r, 'kind'), '') });
      if (dealer && !findBy('dealers', dealer)) out.newDealers.set(fold(dealer), dealer);
      g.items.push({ name: item, qty, money: m });
      const paidCell = get(r, 'paid');
      if (txt(paidCell) !== '') g.paid = (g.paid || 0) + money(paidCell);
      const note = txt(get(r, 'note')); if (note) g.notes.push(note);
      g.total = g.items.reduce((a, x) => a + x.money, 0);
    } else {
      const m = money(get(r, 'money'));
      if (!m) { out.skipped.push({ line, why: 'Thiếu số tiền' }); continue; }
      plots.forEach(notePlot);
      const g = { date, plots, what: txt(get(r, 'what')), note: txt(get(r, 'note')), money: m, total: m, lines: [line] };
      out.groups.push(g);
    }
    out.rows++;
  }
  out.total = out.groups.reduce((a, g) => a + (g.total || 0), 0);
  out.opts = opts;
  return out;
}

export const groupTitle = (kind, g) => kind === 'shift' ? (g.type === 'khac' && g.typeText ? g.typeText : taskName(g.type))
  : kind === 'buy' ? `Nhập ${g.items.length} món${g.dealer ? ' · ' + g.dealer : ''}` : (g.what || 'Chi phí khác');

// ---------- Nhập thật ----------
// Lô mới lấy cây trồng nhiều nhất trong vườn
function mainCrop() {
  const n = {};
  for (const p of S.plots) n[p.crop] = (n[p.crop] || 0) + 1;
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'khac';
}
export async function commit(pv, fileName = '') {
  const imp = { id: uid(), date: today(), at: Date.now(), kind: pv.kind, name: fileName, rows: pv.rows, records: pv.groups.length,
    created: { items: [], plots: [], workers: [], dealers: [] } };
  const make = async (store, name, extra) => {
    const o = await save(store, { id: uid(), name, importId: imp.id, ...extra });
    imp.created[store].push(o.id);
    return o;
  };
  const plotIds = async names => {
    const ids = [];
    for (const n of names) { let p = findPlot(n); if (!p) p = await make('plots', n, { crop: mainCrop(), trees: '', area: '', year: '' }); ids.push(p.id); }
    return ids;
  };
  const itemId = async (name, unit, kind) => { let it = findBy('items', name); if (!it) { const info = pv.newItems.get(fold(name)) || {}; it = await make('items', name, { kind: info.kind || kind || 'vattu', unit: info.unit || unit || '', min: '', photoIds: [] }); } return it.id; };
  const o = pv.opts || {};
  await quietly(async () => {
    if (pv.kind === 'buy') {
      for (const g of pv.groups) {
        let dealerId = '';
        if (g.dealer) { let d = findBy('dealers', g.dealer); if (!d) d = await make('dealers', g.dealer, { phone: '', note: '' }); dealerId = d.id; }
        const lines = [];
        for (const x of g.items) lines.push({ itemId: await itemId(x.name), qty: x.qty, price: x.money });
        const total = lines.reduce((a, l) => a + l.price, 0);
        const paidNow = !dealerId ? total : g.paid != null ? Math.min(g.paid, total) : o.paidAll === false ? 0 : total;
        await savePurchase({ id: uid(), date: g.date, dealerId, paidNow, note: g.notes.join('; '), photoIds: [], importId: imp.id }, lines);
      }
    } else if (pv.kind === 'other') {
      for (const g of pv.groups) {
        await saveShift({ id: uid(), date: g.date, type: 'khac', plotIds: await plotIds(g.plots), weather: '', materials: [], labor: [], other: g.money,
          otherNote: g.what || 'Chi phí khác', note: g.note, photoIds: [], recipeId: '', tanks: '', importId: imp.id });
      }
    } else {
      for (const g of pv.groups) {
        const mats = [];
        for (const x of g.mats) mats.push({ itemId: await itemId(x.name, x.unit), qty: x.qty, money: x.money });
        const labor = [];
        for (const l of g.labor) { let w = findBy('workers', l.name); if (!w) w = await make('workers', l.name, { rate: l.rate, phone: '' }); labor.push({ workerId: w.id, cong: l.cong, rate: l.rate }); }
        /** @type {any} */
        const sh = { id: uid(), date: g.date, type: g.type, plotIds: await plotIds(g.plots), weather: g.weather, materials: mats.filter(m => m.qty > 0), labor, other: g.other,
          otherNote: g.other ? 'Chi phí khác (nhập từ file)' : '', note: g.notes.join('; '), photoIds: [], recipeId: '', tanks: '', importId: imp.id };
        // Vật tư có tiền nhưng không có số lượng: tính vào chi phí khác để không mất tiền
        for (const m of mats) if (!(m.qty > 0) && m.money) { sh.other += m.money; sh.otherNote = 'Vật tư (nhập từ file)'; }
        if (o.useStock !== false) await saveShift(sh);
        else {
          sh.materials = sh.materials.map(l => ({ itemId: l.itemId, qty: +l.qty, cost: Math.round(+l.qty * itemAvg(l.itemId)) }));
          sh.labor = sh.labor.map(l => ({ ...l, amount: Math.round(l.cong * l.rate) }));
          await save('shifts', sh);
        }
        // Giữ đúng số tiền vật tư ghi trong file
        const saved = byId('shifts', sh.id);
        let changed = false;
        saved.materials = saved.materials.map(l => { const src = mats.find(m => m.itemId === l.itemId && m.qty === l.qty && m.money); if (src) { changed = true; return { ...l, cost: src.money }; } return l; });
        if (changed) await save('shifts', saved);
        if (o.laborPaid !== false) for (const l of saved.labor) await save('payments', { id: uid(), workerId: l.workerId, amount: l.amount, date: g.date, note: 'Đã trả (nhập từ file)', importId: imp.id });
      }
    }
    await save('imports', imp);
  });
  return imp;
}

// ---------- Huỷ cả một lần nhập ----------
export const importsList = () => [...S.imports].sort((a, b) => (b.at || 0) - (a.at || 0));
export function importCounts(imp) {
  return {
    shifts: S.shifts.filter(x => x.importId === imp.id).length,
    purchases: S.purchases.filter(x => x.importId === imp.id).length,
    payments: S.payments.filter(x => x.importId === imp.id).length
  };
}
export async function undoImport(imp) {
  const kept = [];
  await quietly(async () => {
    for (const s of S.shifts.filter(x => x.importId === imp.id)) await deleteShift(s);
    for (const p of S.purchases.filter(x => x.importId === imp.id)) await deletePurchase(p);
    for (const p of S.payments.filter(x => x.importId === imp.id)) await remove('payments', p.id);
    // Mục tạo mới lúc nhập: chỉ xoá khi không còn dùng ở đâu khác
    const usedItem = id => S.moves.some(m => m.itemId === id) || S.recipes.some(r => (r.lines || []).some(l => l.itemId === id)) || S.plans.some(p => (p.materials || []).some(l => l.itemId === id));
    const usedPlot = id => S.shifts.some(s => (s.plotIds || []).includes(id)) || S.plans.some(p => (p.plotIds || []).includes(id)) || S.flowers.some(f => f.plotId === id) || S.notes.some(n => (n.plotIds || []).includes(id));
    const usedWorker = id => S.shifts.some(s => (s.labor || []).some(l => l.workerId === id)) || S.payments.some(p => p.workerId === id);
    const usedDealer = id => S.purchases.some(p => p.dealerId === id) || S.dealerPays.some(p => p.dealerId === id);
    const used = { items: usedItem, plots: usedPlot, workers: usedWorker, dealers: usedDealer };
    for (const [store, ids] of Object.entries(imp.created || {})) for (const id of ids) {
      if (!byId(store, id)) continue;
      if (used[store](id)) kept.push(byId(store, id).name); else await remove(store, id);
    }
    await remove('imports', imp.id);
  });
  return kept;
}

// ---------- File Excel mẫu của Nongdan ----------
export function templateSheets() {
  const t = today(), d = n => { const x = new Date(t); x.setDate(x.getDate() - n); return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()}`; };
  return [
    { name: 'Ca làm', widths: [12, 14, 12, 18, 10, 8, 13, 14, 9, 12, 12, 24],
      rows: [['Ngày', 'Việc làm', 'Lô', 'Vật tư', 'Số lượng', 'Đơn vị', 'Tiền vật tư', 'Người làm', 'Số công', 'Giá công', 'Chi phí khác', 'Ghi chú'],
        [d(3), 'Bón phân', 'Lô A', 'NPK 16-16-8', 200, 'kg', 3600000, 'Anh Tư', 2, 300000, '', 'Bón sau mưa'],
        [d(3), 'Bón phân', 'Lô A', 'Phân Ure', 50, 'kg', 600000, '', '', '', '', ''],
        [d(1), 'Tưới', 'Lô A, Lô B', '', '', '', '', '', '', '', 150000, 'Dầu máy bơm']] },
    { name: 'Nhập hàng', widths: [12, 20, 10, 10, 8, 12, 13, 18, 13, 20],
      rows: [['Ngày mua', 'Mặt hàng', 'Loại', 'Số lượng', 'Đơn vị', 'Đơn giá', 'Thành tiền', 'Đại lý', 'Đã trả', 'Ghi chú'],
        [d(10), 'NPK 16-16-8', 'Phân bón', 500, 'kg', 18000, 9000000, 'Đại lý Hai Lúa', 5000000, 'Mua chịu một phần'],
        [d(10), 'Thuốc trừ rệp', 'Thuốc', 4, 'chai', 180000, 720000, 'Đại lý Hai Lúa', '', '']] },
    { name: 'Chi phí khác', widths: [12, 24, 13, 12, 24],
      rows: [['Ngày', 'Khoản chi', 'Số tiền', 'Lô', 'Ghi chú'],
        [d(5), 'Thuê máy cắt cỏ', 400000, 'Lô B', ''],
        [d(2), 'Tiền điện bơm tưới', 350000, '', 'Tháng này']] },
    { name: 'Hướng dẫn', widths: [100],
      rows: [['Cách ghi để nhập vào Nongdan'],
        ['Mỗi trang là một loại: Ca làm, Nhập hàng, Chi phí khác. Giữ nguyên dòng tiêu đề, ghi mỗi việc hay mỗi món một dòng.'],
        ['Ngày ghi kiểu ngày/tháng/năm, ví dụ 15/12/2026. Tiền ghi số, ví dụ 1200000 hoặc 1.200.000.'],
        ['Lô ghi đúng tên lô trong app, nhiều lô cách nhau dấu phẩy. Để trống là cả vườn.'],
        ['Ca làm: các dòng cùng ngày, cùng việc, cùng lô gộp thành một ca. Tiền công đã trả thì app ghi luôn là đã trả.'],
        ['Nhập hàng: cột Đã trả để trống là trả đủ, ghi 0 là mua chịu cả lần.'],
        ['Xoá các dòng ví dụ trước khi ghi số liệu thật. Trong Nongdan: Mục khác, Nhập từ Excel, chọn file này.']] }
  ];
}
