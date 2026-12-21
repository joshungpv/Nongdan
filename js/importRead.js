// @ts-check
// Đọc bảng tính để nhập: các kiểu dữ liệu và cột, đọc ngày, tiền, việc làm kiểu Việt Nam,
// tìm dòng tiêu đề, ghép cột, và file Excel mẫu. Không đọc hay ghi dữ liệu vườn.
import { TASKS } from './store.js';
import { today } from './util.js';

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
      { k: 'by', label: 'Trả theo (công hay ký hái)', pats: ['tra theo', 'tinh theo', 'tra cong theo', 'tinh cong theo'] },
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
  },
  plots: {
    name: 'Danh sách lô', hint: 'Mỗi dòng là một lô: tên lô, cây trồng, số trụ, số hàng. Lô chưa có thì tạo mới, lô đã có thì điền thêm phần còn trống.',
    fields: [
      { k: 'name', label: 'Tên lô', need: true, pats: ['ten lo', 'lo', 'lo vuon', 'thua', 'ten thua', 'khu'] },
      { k: 'crop', label: 'Cây trồng', pats: ['cay trong', 'loai cay', 'cay'] },
      { k: 'trees', label: 'Số trụ, số cây', pats: ['so tru', 'so cay', 'so goc', 'tong so tru', 'tong so cay'] },
      { k: 'rows', label: 'Số hàng', pats: ['so hang', 'hang'] },
      { k: 'cols', label: 'Số trụ mỗi hàng', pats: ['tru moi hang', 'cay moi hang', 'so tru moi hang', 'so cay moi hang', 'so tru 1 hang', 'so cay 1 hang'] },
      { k: 'year', label: 'Năm trồng', pats: ['nam trong', 'trong nam', 'nam'] },
      { k: 'area', label: 'Diện tích', pats: ['dien tich', 'dt'] },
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
export const num = v => { const n = parseNum(v); return isFinite(n) ? n : 0; };
export const money = v => Math.round(num(v));
export const txt = v => String(v ?? '').trim();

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
// Trang sổ thu hoạch, bán, trả tiền (VD trang "Thu hoạch" hay trang xem của file xuất): app chưa nhập loại này
const VIEW_SIGNS = ['thu hoach', 'san luong', 'nong san', 'so ky', 'gia ban', 'nguoi mua', 'da nhan', 'loai dong', 'khoan tra', 'tra cho', 'ky dem phoi'];
// Trang Sơ đồ trụ của file Nongdan xuất: chỉ để xem, có cột Ngày ghi, Lô nhưng không phải ca làm
export const isPostSheet = (name, headers) => /\bso do (tru|cay)\b/.test(fold(name)) || ['hang', 'tinh trang'].every(h => headers.map(fold).includes(h));
export function viewOnly(name, headers) {
  const hs = headers.map(fold).filter(Boolean), n = fold(name);
  if (isPostSheet(name, headers)) return true;
  if (kindScore(headers).score > 0) return false;
  return /\b(thu hoach|ban hang|tra tien|doc truoc|san luong)\b/.test(n) || hs.some(h => VIEW_SIGNS.some(s => h === s || h.includes(s)));
}
export const isTotalRow = cells => cells.some(c => /^(tong|cong|sum|total|tong cong|cong don|tong so)$|^tong /.test(fold(c)));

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

// Đoán kiểu dữ liệu theo tiêu đề: đếm các cột riêng của từng loại sổ.
// "Đơn giá công" là của sổ ca làm, không phải sổ nhập hàng. score 0: không giống sổ nào (VD trang Thu hoạch).
const SIGNS = {
  shift: ['cong viec', 'viec lam', 'loai viec', 'nguoi lam', 'so cong', 'ngay cong', 'gia cong', 'don gia cong', 'tien cong', 'nhan cong', 'chi khac', 'phan thuoc', 'vat tu', 'viec'],
  buy: ['dai ly', 'ngay mua', 'ngay nhap', 'noi mua', 'nha cung cap', 'ncc', 'da tra', 'tra truoc', 'mat hang', 'ten hang', 'don gia'],
  other: ['khoan chi', 'chi phi', 'muc chi', 'noi dung chi'],
  plots: ['ten lo', 'so tru', 'so cay', 'so goc', 'so hang', 'tru moi hang', 'cay moi hang', 'nam trong', 'dien tich', 'cay trong']
};
/** @param {any[]} headers */
export function kindScore(headers) {
  const hs = headers.map(fold).filter(Boolean);
  /** @type {Record<string, number>} */
  const sc = {};
  for (const [k, ws] of Object.entries(SIGNS)) {
    // mỗi cột tính cho một dấu hiệu dài nhất khớp, để "don gia cong" không tính thêm "don gia"
    sc[k] = hs.reduce((a, h) => a + (ws.some(w => h === w || h.startsWith(w + ' ') || h.endsWith(' ' + w) || h.includes(' ' + w + ' ')) ? 1 : 0), 0);
  }
  for (const h of hs) if (/^don gia\b/.test(h) && /cong/.test(h)) sc.buy--;
  if (sc.other && !sc.shift && !sc.buy) sc.other += 1;
  const kind = Object.keys(sc).sort((a, b) => sc[b] - sc[a])[0];
  return { kind: sc[kind] > 0 ? kind : 'shift', score: Math.max(0, sc[kind]) };
}
/** @param {any[]} headers */
export const guessKind = headers => kindScore(headers).kind;

// Ô "Lô" có thể ghi nhiều lô: "Lô A, Lô B". "Cả vườn" thì không gắn lô nào.
export const splitPlots = v => { const s = txt(v); if (!s || /^(ca vuon|tat ca|toan vuon)$/.test(fold(s))) return []; return s.split(/[,;/+&]|\s-\s|\bvà\b/).map(x => x.trim()).filter(Boolean); };

// ---------- File Excel mẫu của Nongdan ----------
export function templateSheets() {
  const t = today(), d = n => { const x = new Date(t); x.setDate(x.getDate() - n); return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()}`; };
  return [
    { name: 'Lô', widths: [14, 12, 10, 10, 16, 11, 12, 24],
      rows: [['Tên lô', 'Cây trồng', 'Số trụ', 'Số hàng', 'Số trụ mỗi hàng', 'Năm trồng', 'Diện tích', 'Ghi chú'],
        ['Lô A', 'Tiêu', 600, 20, 30, 2018, '0,5 ha', ''],
        ['Lô B', 'Tiêu', 800, 25, 32, 2015, '0,7 ha', 'Trụ bê tông']] },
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
        ['Mỗi trang là một loại: Lô, Ca làm, Nhập hàng, Chi phí khác. Giữ nguyên dòng tiêu đề, ghi mỗi lô, mỗi việc hay mỗi món một dòng.'],
        ['Lô: tên lô, cây trồng (Tiêu, Cà phê, Sầu riêng), số trụ, số hàng và số trụ mỗi hàng để vẽ sơ đồ trụ. Nhập trang này trước.'],
        ['Ngày ghi kiểu ngày/tháng/năm, ví dụ 15/12/2026. Tiền ghi số, ví dụ 1200000 hoặc 1.200.000.'],
        ['Lô ghi đúng tên lô trong app, nhiều lô cách nhau dấu phẩy. Để trống là cả vườn.'],
        ['Ca làm: các dòng cùng ngày, cùng việc, cùng lô gộp thành một ca. Tiền công đã trả thì app ghi luôn là đã trả.'],
        ['Nhập hàng: cột Đã trả ghi số tiền đã trả cho món ở dòng đó. Để trống là đã trả đủ món đó, ghi 0 là mua chịu món đó.'],
        ['Xoá các dòng ví dụ trước khi ghi số liệu thật. Trong Nongdan: Mục khác, Nhập từ Excel, chọn file này.']] }
  ];
}
