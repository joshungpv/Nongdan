// @ts-check
// Xuất sổ vườn ra file Excel (.xlsx) để xem, in, gửi người khác.
// Trang Ca làm, Nhập hàng, Chi phí khác ghi đúng cột của file mẫu nên nhập lại được bằng Nhập từ Excel.
// Thu hoạch và bán chỉ để xem; Trả tiền được đọc kèm khi nhập Ca làm, Nhập hàng. Ảnh không xuất.
import { S, byId, taskName, KINDS, purchaseLines } from './store.js';
import { writeXlsx } from './xlsx.js';
import { today } from './util.js';

const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD' sang 'dd/mm/yyyy' như nông dân hay ghi */
const dmy = (/** @type {string} */ d) => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
const nOr = (/** @type {any} */ v) => { const n = +v; return isFinite(n) && n ? Math.round(n * 1000) / 1000 : ''; };
const byDate = (/** @type {any[]} */ a) => [...a].sort((x, y) => String(x.date).localeCompare(String(y.date)) || String(x.id).localeCompare(String(y.id)));
const plotNames = (/** @type {string[]} */ ids) => (ids || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ');
const nameOf = (/** @type {string} */ store, /** @type {string} */ id) => byId(store, id)?.name || '';

// Khoản chi phí khác: ca "Việc khác" chỉ có tiền chi, không vật tư, không công
const onlyOther = (/** @type {any} */ s) => s.type === 'khac' && !(s.materials || []).length && !(s.labor || []).length && +s.other > 0;

export const SHIFT_HEAD = ['Ngày', 'Việc làm', 'Lô', 'Vật tư', 'Số lượng', 'Đơn vị', 'Tiền vật tư', 'Người làm', 'Số công', 'Giá công', 'Trả theo', 'Chi phí khác', 'Ghi chú'];
export const BUY_HEAD = ['Ngày mua', 'Mặt hàng', 'Loại', 'Số lượng', 'Đơn vị', 'Đơn giá', 'Thành tiền', 'Đại lý', 'Đã trả', 'Ghi chú'];
export const OTHER_HEAD = ['Ngày', 'Khoản chi', 'Số tiền', 'Lô', 'Ghi chú'];

/** Ca làm: mỗi dòng một vật tư và một người làm; dòng đầu của ca ghi chi phí khác và ghi chú */
function shiftRows() {
  const rows = [];
  for (const s of byDate(S.shifts.filter(x => !onlyOther(x)))) {
    const mats = s.materials || [], lab = s.labor || [];
    const n = Math.max(1, mats.length, lab.length);
    for (let i = 0; i < n; i++) {
      const m = mats[i], l = lab[i], it = m && byId('items', m.itemId);
      rows.push([dmy(s.date), taskName(s.type), plotNames(s.plotIds),
        it ? it.name : '', m ? nOr(m.qty) : '', it ? it.unit || '' : '', m ? nOr(m.cost) : '',
        l ? nameOf('workers', l.workerId) || 'Công thuê' : '', l ? nOr(l.cong) : '', l ? nOr(l.rate) : '', l ? (l.by === 'kg' ? 'ký' : 'công') : '',
        i === 0 ? nOr(s.other) : '',
        i === 0 ? [s.note, s.other && s.otherNote ? s.otherNote : ''].filter(Boolean).join('; ') : '']);
    }
  }
  return rows;
}

/** Nhập hàng: mỗi món một dòng. Tiền đã trả chia vào từng món để nhập lại ra đúng nợ đại lý */
function buyRows() {
  const rows = [];
  for (const p of byDate(S.purchases)) {
    const lines = purchaseLines(p.id), total = lines.reduce((a, l) => a + (+l.price || 0), 0);
    let left = p.dealerId ? Math.min(+p.paidNow || 0, total) : total;
    lines.forEach((l, i) => {
      const it = byId('items', l.itemId), price = +l.price || 0, paid = Math.min(left, price);
      left -= paid;
      rows.push([dmy(p.date), it?.name || '', KINDS[it?.kind] || '', nOr(l.qty), it?.unit || '', l.qty ? Math.round(price / l.qty) : '', price,
        nameOf('dealers', p.dealerId), paid, i === 0 ? p.note || '' : '']);
    });
  }
  return rows;
}

const otherRows = () => byDate(S.shifts.filter(onlyOther)).map(s => [dmy(s.date), s.otherNote || 'Chi phí khác', +s.other, plotNames(s.plotIds), s.note || '']);

const SALE_KIND = { thu: 'Thu hoạch', phoi: 'Phơi xong', ban: 'Bán', thu_tien: 'Người mua trả thêm' };
function saleRows() {
  return byDate(S.sales || []).map(s => {
    const total = s.kind === 'ban' ? Math.round((+s.qty || 0) * (+s.price || 0)) : s.kind === 'thu_tien' ? +s.amount || 0 : '';
    const got = s.kind === 'ban' ? Math.min(+s.received || 0, +total || 0) : s.kind === 'thu_tien' ? +s.amount || 0 : '';
    return [dmy(s.date), SALE_KIND[s.kind] || s.kind, s.kind === 'phoi' ? `${s.from || ''} ra ${s.product || ''}` : s.product || '', plotNames(s.plotIds),
      s.kind === 'phoi' ? nOr(s.fromQty) : '', nOr(s.qty), s.kind === 'ban' ? nOr(s.price) : '', total, s.buyer || '', got, s.note || ''];
  });
}

function payRows() {
  const w = S.payments.map(p => ({ date: p.date, id: p.id, to: nameOf('workers', p.workerId) || 'Người làm', what: 'Trả công', amount: +p.amount || 0, note: p.note || '' }));
  const d = S.dealerPays.map(p => ({ date: p.date, id: p.id, to: nameOf('dealers', p.dealerId) || 'Đại lý', what: 'Trả nợ đại lý', amount: +p.amount || 0, note: p.note || '' }));
  return byDate([...w, ...d]).map(x => [dmy(x.date), x.what, x.to, x.amount, x.note]);
}

// Sơ đồ trụ: trụ đã ghi bệnh, chết, trồng dặm, việc cần làm
const POST_ST = { benh: 'Bệnh', theo_doi: 'Cần theo dõi', chet: 'Chết', dam: 'Trồng dặm', trong: 'Chỗ trống', khoe: 'Đã khoẻ lại' };
const postRows = () => [...(S.posts || [])].sort((a, b) => nameOf('plots', a.plotId).localeCompare(nameOf('plots', b.plotId), 'vi', { numeric: true }) || a.row - b.row || a.col - b.col)
  .map(x => [nameOf('plots', x.plotId), x.row, x.col, POST_ST[x.status] || '', x.note || '', dmy(x.date), x.job || '', x.job ? (x.jobDone ? 'Đã làm' : 'Chưa làm') : '', nameOf('workers', x.workerId) || '']);

/** Các trang của file xuất; trang trống vẫn có dòng tiêu đề */
export function exportSheets() {
  return [
    { name: 'Ca làm', widths: [12, 14, 14, 20, 10, 8, 13, 14, 9, 12, 9, 12, 28], rows: [SHIFT_HEAD, ...shiftRows()] },
    { name: 'Nhập hàng', widths: [12, 22, 10, 10, 8, 12, 13, 18, 13, 20], rows: [BUY_HEAD, ...buyRows()] },
    { name: 'Chi phí khác', widths: [12, 26, 13, 14, 24], rows: [OTHER_HEAD, ...otherRows()] },
    { name: 'Thu hoạch và bán', widths: [12, 18, 22, 14, 11, 10, 11, 14, 16, 14, 20],
      rows: [['Ngày', 'Loại dòng', 'Nông sản', 'Lô', 'Ký đem phơi', 'Số ký', 'Giá bán', 'Thành tiền', 'Người mua', 'Đã nhận', 'Ghi chú'], ...saleRows()] },
    { name: 'Trả tiền', widths: [12, 16, 20, 13, 24], rows: [['Ngày', 'Khoản trả', 'Trả cho', 'Số tiền', 'Ghi chú'], ...payRows()] },
    { name: 'Sơ đồ trụ', widths: [14, 7, 7, 14, 28, 12, 20, 10, 16], rows: [['Lô', 'Hàng', 'Trụ', 'Tình trạng', 'Ghi chú', 'Ngày ghi', 'Việc cần làm', 'Việc', 'Giao cho'], ...postRows()] },
    { name: 'Đọc trước', widths: [100], rows: [['File xuất từ Nongdan ngày ' + dmy(today())],
      ['Trang Ca làm, Nhập hàng, Chi phí khác ghi đúng cột của file mẫu, nhập lại được bằng Nhập từ Excel (ví dụ khi chuyển sang vườn mới).'],
      ['Khi nhập lại: app đọc trang Trả tiền để ghi lại các lần trả công và trả nợ đại lý, nên nợ giữ đúng. Nên nhập trang Nhập hàng trước để kho không bị âm.'],
      ['Ca hái trả theo ký: cột Trả theo ghi "ký", Số công là số ký hái, Giá công là giá mỗi ký. Nhập lại thì app tự ghi lại số ký hái vào Thu hoạch.'],
      ['Trang Thu hoạch và bán, Sơ đồ trụ chỉ để xem, app không nhập lại trang này: các lần thu hoạch ghi tay, phơi, bán thì ghi lại trong app. Nhập lại vào vườn đã có số liệu thì app báo và bỏ qua mục trùng. Ảnh không có trong file.']] }
  ];
}

/** Tải file Excel về máy */
export function downloadExcel() {
  const blob = writeXlsx(exportSheets());
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const t = today();
  a.download = `nongdan-so-vuon-${t.slice(0, 4)}-${pad(+t.slice(5, 7))}-${t.slice(8, 10)}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
