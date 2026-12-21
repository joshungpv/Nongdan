// Nhập từ Excel, CSV, Google Sheets hay chữ dán từ bảng tính
import { esc, fmtDate, money, num, today } from '../util.js';
import { ask, toast, chip, opt } from '../ui.js';
import { readFile, parseDelimited, writeXlsx } from '../xlsx.js';
import { downloadExcel } from '../exporter.js';
import {
  KINDS, guessHeader, guessMap, guessKind, kindScore, viewOnly, isPostSheet, findSavedMap, applySaved, saveMap, savedMaps, deleteSavedMap,
  preview, groupTitle, commit, importsList, importCounts, undoImport, templateSheets, rowsSig, paySheet, readPays, payText
} from '../importer.js';
import { plotMapHtml } from '../importExtra.js';

export const title = 'Nhập từ Excel';

// Trạng thái màn hình, giữ qua các lần vẽ lại
let src = null;      // { name, sheets: [{ name, rows }], done: [chỉ số trang đã nhập lần này] }
let si = 0, hdr = 0, kind = 'shift', map = {}, saved = null, paste = '', mapName = '';
let picked = false;  // người dùng đã tự chọn "Đây là sổ gì?" cho trang đang xem
let opts = { useStock: true, laborPaid: true, paidAll: true, skipDup: true };
let busy = false;
let leftOver = '';   // sau khi nhập hết: trang nào trong file chưa nhập được
let pays = null;     // trang Trả tiền của file Nongdan xuất: { labor, dealer }, null nếu file không có

const colName = i => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
const cell = v => v === '' || v == null ? '' : typeof v === 'number' ? num(v) : /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v) : String(v);
const rows = () => src ? src.sheets[si].rows : [];
const headers = () => (rows()[hdr] || []).map(v => String(v ?? '').trim());

// Chọn trang, đoán dòng tiêu đề, kiểu dữ liệu và cách ghép cột (dùng lại cách đã lưu nếu tiêu đề khớp).
// Mỗi trang đoán lại từ đầu: trang mua phân không được giữ loại "Ca làm" của trang trước.
function setup() {
  hdr = guessHeader(rows());
  picked = false;
  guess();
}
// Đoán lại theo dòng tiêu đề đang chọn; giữ loại sổ người dùng đã tự chọn
function guess() {
  const hs = headers();
  saved = findSavedMap(hs);
  if (saved && (!picked || saved.kind === kind)) { kind = saved.kind; map = applySaved(saved, hs); opts = { ...opts, ...(saved.opts || {}) }; mapName = saved.name; }
  else { saved = null; if (!picked) kind = guessKind(hs); map = guessMap(hs, kind); mapName = ''; }
}
// Đã nhập đúng trang này chưa (so nội dung trang, hoặc tên file với lần nhập cũ chưa có dấu)
const sameBefore = () => {
  if (!src) return null;
  const sig = rowsSig(rows());
  return importsList().find(p => p.sig ? p.sig === sig : p.name === src.name && p.kind === kind) || null;
};
const toAdd = pv => pv.groups.length - (opts.skipDup !== false ? pv.dups : 0);
const unitOf = k => k === 'buy' ? 'lần nhập hàng' : k === 'other' ? 'khoản chi' : 'ca làm';
// "4 khoản chi, 2 lần trả công" cho một lần nhập
function importParts(imp) {
  const c = importCounts(imp);
  return [c.shifts && `${c.shifts} ${imp.kind === 'other' ? 'khoản chi' : 'ca làm'}`, c.purchases && `${c.purchases} lần nhập hàng`, c.payments && `${c.payments} lần trả công`, c.dealerPays && `${c.dealerPays} lần trả nợ đại lý`].filter(Boolean).join(', ');
}

// Trang kế tiếp của cùng file còn chưa nhập và trông giống một loại sổ nhập được
function nextSheet() {
  if (!src) return -1;
  for (let k = 1; k < src.sheets.length; k++) {
    const i = (si + k) % src.sheets.length;
    if (src.done.includes(i)) continue;
    const rs = src.sheets[i].rows, h = (rs[guessHeader(rs)] || []).map(v => String(v ?? '').trim());
    if (!isPostSheet(src.sheets[i].name, h) && (findSavedMap(h) || kindScore(h).score > 0)) {
      const sig = rowsSig(rs);
      if (!importsList().some(p => p.sig === sig)) return i;
    }
  }
  return -1;
}
// Trang thu hoạch, bán, trả tiền trong file đang mở: app chưa nhập được, nói rõ để khỏi tưởng đã nhập
const headOf = sh => (sh.rows[guessHeader(sh.rows)] || []).map(v => String(v ?? '').trim());
const viewSheets = () => src ? src.sheets.filter(sh => viewOnly(sh.name, headOf(sh)) && sh !== paySheet(src.sheets)).map(sh => sh.name) : [];
const payList = () => !pays ? null : kind === 'shift' ? pays.labor : kind === 'buy' ? pays.dealer : null;
const payNote = () => payText(kind, payList());
const viewNote = names => `Trang ${names.map(n => `"${esc(n)}"`).join(', ')} chưa nhập được: app chỉ nhập ca làm, nhập hàng và chi phí khác. Sơ đồ trụ ghi ở mục <a href="#so-do">Sơ đồ trụ</a>. Thu hoạch, phơi, bán thì ghi ở mục <a href="#thu-hoach">Thu hoạch &amp; bán</a>.`;
// File đang mở có trang nhập hàng chưa nhập không
const otherBuy = () => !!src && src.sheets.some((sh, i) => i !== si && !src.done.includes(i) && kindScore((sh.rows[guessHeader(sh.rows)] || []).map(v => String(v ?? ''))).kind === 'buy');

function load(name, sheets) {
  const usable = sheets.filter(s => s.rows.some(r => r.some(c => String(c ?? '').trim())));
  if (!usable.length) return toast('Không thấy dữ liệu nào trong file này');
  src = { name, sheets: usable, done: [] };
  leftOver = '';
  pays = paySheet(usable) ? readPays(paySheet(usable)) : null;
  opts.skipDup = true;
  si = Math.max(0, usable.findIndex(sh => !viewOnly(sh.name, headOf(sh))));
  setup();
}

export function render(root) {
  if (!root.querySelector('#i-file')) leftOver = ''; // vừa mở trang từ mục khác: bỏ câu báo của lần nhập trước
  const note = leftOver;
  const maps = savedMaps();
  const past = importsList();
  root.innerHTML = `
  <div class="head"><h1>Nhập từ Excel</h1><div class="row"><button class="btn" data-export-x>Xuất ra Excel</button><button class="btn" data-tpl>Tải file mẫu</button></div></div>
  <p class="note" style="margin-bottom:12px">Đưa sổ sách đang ghi trong Excel, CSV hay Google Sheets vào Nongdan. App đọc file ngay trên máy, không gửi đi đâu. Nhập xong vẫn huỷ được cả lần nhập.</p>
  <div class="grid">
    <article class="card">
      <h2>1. Chọn file</h2>
      <p class="small muted">File Excel (.xlsx) hoặc CSV. File .xls kiểu cũ thì mở bằng Excel, lưu lại thành .xlsx trước.</p>
      <label class="btn pri" style="width:max-content"><input type="file" id="i-file" accept=".xlsx,.xlsm,.csv,.tsv,.txt,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>Chọn file trên máy</label>
      <details class="gs" style="margin-top:12px"><summary class="small" style="cursor:pointer;font-weight:600">Sổ đang ghi trên Google Sheets?</summary>
        <ol class="small">
          <li>Mở bảng tính trên Google Sheets, chọn đúng trang muốn nhập.</li>
          <li>Bấm Tệp › Tải xuống › Microsoft Excel (.xlsx). Muốn lấy riêng trang đang mở thì chọn Giá trị được phân tách bằng dấu phẩy (.csv).</li>
          <li>Quay lại đây, bấm "Chọn file trên máy" và chọn file vừa tải (thường nằm trong mục Tải xuống).</li>
        </ol>
        <p class="small muted">Trên điện thoại: trong app Google Sheets bấm dấu ba chấm › Chia sẻ và xuất › Lưu dưới dạng › Excel. Hoặc dùng cách dán bên cạnh.</p>
      </details>
    </article>
    <article class="card">
      <h2>Hoặc dán từ bảng tính</h2>
      <p class="small muted">Trong Excel hay Google Sheets, bôi đen các ô (lấy cả dòng tiêu đề), bấm Sao chép, rồi dán vào ô dưới.</p>
      <textarea id="i-paste" rows="5" placeholder="Dán các ô đã sao chép vào đây">${esc(paste)}</textarea>
      <div class="row"><button class="btn sm pri" data-usepaste>Dùng chữ đã dán</button>${paste ? '<button class="btn sm ghost" data-clearpaste>Xoá</button>' : ''}</div>
    </article>
  </div>
  ${note ? `<p class="note warn" style="margin-top:16px">${note}</p>` : ''}
  ${src ? body() : ''}
  ${maps.length ? `<article class="card" style="margin-top:16px"><h2>Cách ghép cột đã lưu</h2>
    <p class="small muted">Khi file có cùng dòng tiêu đề, app tự dùng lại cách ghép này.</p>
    <ul class="list">${maps.map(m => `<li><div class="main"><b>${esc(m.name)}</b><span class="small muted">${esc(KINDS[m.kind]?.name || '')} · ${Object.keys(m.cols).length} cột · lưu ${fmtDate(m.at)}</span></div><button class="btn sm ghost" data-delmap="${m.id}">Xoá</button></li>`).join('')}</ul></article>` : ''}
  ${past.length ? `<article class="card" style="margin-top:16px"><h2>Các lần đã nhập</h2>
    <ul class="list">${past.map(p => { const parts = importParts(p) || 'không còn mục nào';
      return `<li><div class="main"><b>${esc(p.name || KINDS[p.kind]?.name || 'Lần nhập')}</b><span class="small muted">${fmtDate(p.date)} · ${p.sheet ? `Trang ${esc(p.sheet)} · ` : ''}${esc(KINDS[p.kind]?.name || '')} · ${parts}</span></div><button class="btn sm danger" data-undo="${p.id}">Huỷ lần nhập này</button></li>`; }).join('')}</ul></article>` : ''}`;
  wire(root);
}

function body() {
  const rs = rows(), hs = headers(), k = KINDS[kind];
  const pv = preview(rs, hdr, kind, map, opts);
  const missing = k.fields.filter(f => f.need && !(f.k in map));
  const sample = rs.slice(hdr + 1, hdr + 6);
  const width = Math.min(Math.max(hs.length, ...sample.map(r => r.length)), 16);
  const colOpts = sel => opt('', '(không có)', sel ?? '') + Array.from({ length: width }, (_, i) => opt(i, `Cột ${colName(i)}${hs[i] ? ': ' + hs[i].slice(0, 30) : ''}`, sel ?? ''));
  const newBits = [
    pv.newItems.size && `${pv.newItems.size} vật tư (${[...pv.newItems.values()].slice(0, 4).map(x => x.name).join(', ')}${pv.newItems.size > 4 ? '…' : ''})`,
    pv.newPlots.size && `${pv.newPlots.size} lô (${[...pv.newPlots.values()].slice(0, 4).join(', ')})`,
    pv.newWorkers.size && `${pv.newWorkers.size} người làm (${[...pv.newWorkers.values()].slice(0, 4).join(', ')})`,
    pv.newDealers.size && `${pv.newDealers.size} đại lý (${[...pv.newDealers.values()].slice(0, 4).join(', ')})`
  ].filter(Boolean);
  const unit = unitOf(kind), before = sameBefore();
  return `
  <article class="card" style="margin-top:16px">
    <h2>2. Ghép cột · ${esc(src.name)}</h2>
    ${viewSheets().length ? `<p class="note warn">${viewNote(viewSheets())}</p>` : ''}
    ${saved ? `<p class="note">Đang dùng cách ghép đã lưu "${esc(saved.name)}".</p>` : ''}
    <div class="row wrap">
      ${src.sheets.length > 1 ? `<label><span>Trang</span><select id="i-sheet">${src.sheets.map((s, i) => opt(i, s.name, si)).join('')}</select></label>` : ''}
      <label><span>Dòng tiêu đề</span><select id="i-hdr">${rs.slice(0, 15).map((r, i) => opt(i, `Dòng ${i + 1}: ${r.filter(c => String(c ?? '').trim()).slice(0, 4).map(cell).join(' | ').slice(0, 60)}`, hdr)).join('')}</select></label>
    </div>
    <p class="small" style="margin:10px 0 4px"><b>Đây là sổ gì?</b></p>
    <div class="chips">${Object.entries(KINDS).map(([id, x]) => chip('data-kind', id, x.name, id === kind)).join('')}</div>
    <p class="small muted">${esc(k.hint)}</p>
    <div class="tbl-wrap"><table class="tbl small"><thead><tr>${Array.from({ length: width }, (_, i) => `<th>${colName(i)}<br>${esc(hs[i] || '')}</th>`).join('')}</tr></thead>
      <tbody>${sample.map(r => `<tr>${Array.from({ length: width }, (_, i) => `<td>${esc(cell(r[i]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="map-grid">${k.fields.map(f => `<label><span>${esc(f.label)}${f.need ? ' *' : ''}</span><select data-map="${f.k}">${colOpts(map[f.k])}</select></label>`).join('')}</div>
    ${kind === 'shift' ? `<label class="check"><input type="checkbox" id="o-stock"${opts.useStock !== false ? ' checked' : ''}> Trừ vật tư đã dùng khỏi Kho</label>
      ${pays ? `<p class="note">${payNote()}</p>`
    : `<label class="check"><input type="checkbox" id="o-labor"${opts.laborPaid !== false ? ' checked' : ''}> Tiền công trong file đã trả hết</label>`}` : ''}
    ${kind === 'buy' ? `<label class="check"><input type="checkbox" id="o-paid"${opts.paidAll !== false ? ' checked' : ''}> Dòng không ghi "Đã trả" là đã trả đủ</label>
      <p class="small muted">App đọc từng dòng: dòng có số ở cột Đã trả lấy đúng số đó, dòng để trống ${opts.paidAll !== false ? 'tính là đã trả đủ món đó' : 'tính là mua chịu cả món đó'}. Số còn nợ đại lý hiện ở từng lần nhập bên dưới.</p>
      ${pays && payNote() ? `<p class="note">${payNote()}</p>` : ''}` : ''}
    <div class="row wrap" style="margin-top:8px"><input id="i-mapname" value="${esc(mapName)}" placeholder="Tên cách ghép, VD: Sổ chi phí của tôi" style="flex:1;min-width:180px"><button class="btn sm" data-savemap>Lưu cách ghép</button></div>
  </article>
  <article class="card" style="margin-top:16px">
    <h2>3. Xem trước</h2>
    ${before ? `<p class="note warn">Trang này đã nhập ngày ${fmtDate(before.date)}. Nhập lần nữa sẽ bị trùng; muốn làm lại thì huỷ lần nhập cũ ở cuối trang trước.</p>` : ''}
    ${missing.length ? `<p class="note warn">Chưa chọn cột cho: ${missing.map(f => esc(f.label)).join(', ')}.</p>` : `
    <p><b>${pv.rows} dòng</b> thành <b>${pv.groups.length} ${unit}</b>, tổng <b>${money(pv.total)}</b>.${pv.skipped.length ? ` Bỏ qua ${pv.skipped.length} dòng.` : ''}</p>
    ${pv.dups ? `<p class="note warn">${pv.dups} ${unit} giống hệt dữ liệu đã có trong vườn (cùng ngày, cùng việc, cùng số tiền). Có thể đã nhập hoặc ghi tay rồi.</p>
      <label class="check"><input type="checkbox" id="o-dup"${opts.skipDup !== false ? ' checked' : ''}> Bỏ qua ${pv.dups} ${unit} trùng</label>` : ''}
    ${newBits.length ? `<p class="small">Sẽ tạo mới: ${esc(newBits.join('; '))}.</p>` : ''}
    ${plotMapHtml(pv, opts.plotMap)}
    ${pv.negStock.length ? `<p class="note warn">Kho sẽ bị âm: ${pv.negStock.map(x => `${esc(x.name)} ${x.isNew ? 'chưa có trong kho' : `trong kho còn ${num(x.have)} ${esc(x.unit)}`}, sổ này dùng ${num(x.use)} ${esc(x.unit)}`).join('; ')}. ${otherBuy() ? 'Nên nhập trang mua hàng trong file này trước. ' : ''}Hoặc bỏ dấu "Trừ vật tư đã dùng khỏi Kho".</p>` : ''}
    <ul class="list small">${pv.groups.slice(0, 40).map(g => `<li${g.dup ? ' style="opacity:.55"' : ''}><div class="main"><b>${g.dup ? 'Trùng · ' : ''}${fmtDate(g.date)} · ${esc(groupTitle(kind, g))}</b><span class="muted">${esc(detail(g))}</span></div><span class="end">${money(g.total || 0)}</span></li>`).join('')}</ul>
    ${pv.groups.length > 40 ? `<p class="small muted">Và ${pv.groups.length - 40} mục nữa.</p>` : ''}
    ${pv.skipped.length ? `<details><summary class="small" style="cursor:pointer">Các dòng bỏ qua (${pv.skipped.length})</summary><ul class="small">${pv.skipped.slice(0, 60).map(s => `<li>Dòng ${s.line}: ${esc(s.why)}</li>`).join('')}</ul></details>` : ''}
    <div class="row"><button class="btn pri" data-go${toAdd(pv) && !busy ? '' : ' disabled'}>Nhập ${toAdd(pv)} ${unit}</button><button class="btn ghost" data-cancel>Thôi, chọn file khác</button></div>`}
  </article>`;

  function detail(g) {
    if (kind === 'buy') return g.items.map(x => `${x.name} ${num(x.qty)}`).join(', ') + (!g.dealer ? '' : g.owe ? ` · trả ${money(g.total - g.owe)}, còn nợ ${money(g.owe)}` : ' · đã trả đủ');
    if (kind === 'other') return [g.plots.join(', '), g.note].filter(Boolean).join(' · ');
    return [g.plots.join(', ') || 'Cả vườn', g.mats.map(x => `${x.name} ${num(x.qty)}`).join(', '), g.labor.map(l => `${l.name} ${num(l.cong)} ${l.by === 'kg' ? 'kg hái' : 'công'}`).join(', '), g.notes.join('; ')].filter(Boolean).join(' · ');
  }
}

function wire(root) {
  const redraw = () => render(root);
  root.querySelector('#i-file').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { load(f.name, await readFile(f)); redraw(); }
    catch (err) { toast(err.message || 'Không đọc được file này'); }
  };
  const ta = root.querySelector('#i-paste');
  ta.oninput = () => { paste = ta.value; };
  root.onclick = async e => {
    if (!root.querySelector('#i-file')) return;
    const t = e.target.closest('button');
    if (!t) return;
    if (t.matches('[data-tpl]')) return downloadTemplate();
    if (t.matches('[data-export-x]')) { downloadExcel(); return toast('Đang tải file Excel sổ vườn. Trang Ca làm, Nhập hàng, Chi phí khác nhập lại được.'); }
    if (t.matches('[data-usepaste]')) {
      paste = ta.value;
      if (!paste.trim()) return toast('Chưa có gì trong ô dán');
      load('Dữ liệu dán ngày ' + fmtDate(today()), [{ name: 'Dữ liệu dán', rows: parseDelimited(paste, paste.includes('\t') ? '\t' : undefined) }]);
      return redraw();
    }
    if (t.matches('[data-clearpaste]')) { paste = ''; return redraw(); }
    if (t.matches('[data-kind]')) { kind = t.dataset.kind; picked = true; map = guessMap(headers(), kind); saved = null; mapName = ''; return redraw(); }
    if (t.matches('[data-savemap]')) {
      mapName = root.querySelector('#i-mapname').value.trim();
      saved = await saveMap(mapName, kind, headers(), map, opts);
      mapName = saved.name;
      toast('Đã lưu cách ghép. Lần sau file cùng tiêu đề sẽ tự ghép.');
      return redraw();
    }
    if (t.matches('[data-delmap]')) {
      const m = savedMaps().find(x => x.id === t.dataset.delmap);
      if (m && await ask(`Xoá cách ghép "${m.name}"?`)) { await deleteSavedMap(m.id); if (saved?.id === m.id) saved = null; toast('Đã xoá cách ghép'); }
      return redraw();
    }
    if (t.matches('[data-cancel]')) { src = null; return redraw(); }
    if (t.matches('[data-go]')) return go(redraw);
    if (t.matches('[data-undo]')) {
      const imp = importsList().find(x => x.id === t.dataset.undo);
      if (!imp) return;
      if (!await ask(`Huỷ lần nhập "${imp.name || KINDS[imp.kind]?.name}"? Sẽ xoá ${importParts(imp) || 'mọi thứ'} đã nhập từ file này, kể cả phần đã sửa sau đó.`, 'Huỷ lần nhập')) return;
      const kept = await undoImport(imp);
      toast(kept.length ? `Đã huỷ. Giữ lại ${kept.join(', ')} vì đang được dùng ở chỗ khác.` : 'Đã huỷ lần nhập');
      return redraw();
    }
  };
  root.onchange = e => {
    if (!root.querySelector('#i-file')) return;
    const el = e.target;
    if (el.id === 'i-sheet') { si = +el.value; setup(); }
    else if (el.id === 'i-hdr') { hdr = +el.value; guess(); }
    else if (el.dataset.map) {
      const k = el.dataset.map;
      if (el.value === '') delete map[k];
      else { for (const [f, i] of Object.entries(map)) if (i === +el.value && f !== k) delete map[f]; map[k] = +el.value; }
    }
    else if (el.id === 'o-stock') opts.useStock = el.checked;
    else if (el.id === 'o-labor') opts.laborPaid = el.checked;
    else if (el.id === 'o-paid') opts.paidAll = el.checked;
    else if (el.id === 'o-dup') opts.skipDup = el.checked;
    else if (el.dataset.plotmap !== undefined) opts = { ...opts, plotMap: { ...opts.plotMap, [el.dataset.plotmap]: el.value } };
    else return;
    redraw();
  };
}

async function go(redraw) {
  if (busy) return;
  const pv = preview(rows(), hdr, kind, map, opts);
  if (!toAdd(pv)) return;
  const news = [
    pv.newItems.size && `${pv.newItems.size} vật tư`, pv.newPlots.size && `${pv.newPlots.size} lô`,
    pv.newWorkers.size && `${pv.newWorkers.size} người làm`, pv.newDealers.size && `${pv.newDealers.size} đại lý`
  ].filter(Boolean);
  const names = [...[...pv.newItems.values()].map(x => x.name), ...pv.newPlots.values(), ...pv.newWorkers.values(), ...pv.newDealers.values()];
  const before = sameBefore();
  if (before && !await ask(`Trang "${src.sheets[si].name}" đã nhập ngày ${fmtDate(before.date)}. Nhập lần nữa thì ${unitOf(kind)} sẽ bị trùng. Vẫn nhập?`, 'Vẫn nhập', false)) return;
  if (news.length && !await ask(`Trong file có tên chưa có trong app: ${names.slice(0, 8).join(', ')}${names.length > 8 ? '…' : ''}. Tạo mới ${news.join(', ')} rồi nhập?`, 'Tạo mới và nhập', false)) return;
  busy = true;
  try {
    const imp = await commit(pv, src.name, { sheet: src.sheets.length > 1 ? src.sheets[si].name : '', sig: rowsSig(rows()), pays: payList() || undefined });
    src.done.push(si);
    const next = nextSheet();
    if (next >= 0) {
      si = next; setup();
      toast(`Đã nhập ${imp.records} mục. Đang mở trang "${src.sheets[si].name}" của cùng file.`);
    } else {
      const vs = viewSheets();
      leftOver = vs.length ? viewNote(vs) : '';
      toast(`Đã nhập ${imp.records} mục.${vs.length ? ` Trang ${vs.map(n => `"${n}"`).join(', ')} chưa nhập được, xem ghi chú trên trang.` : ''} Muốn bỏ thì bấm "Huỷ lần nhập này" ở cuối trang.`);
      src = null; paste = '';
    }
  } catch (err) {
    console.error(err);
    toast('Có lỗi khi nhập: ' + (err.message || err));
  } finally { busy = false; redraw(); }
}

function downloadTemplate() {
  const blob = new Blob([writeXlsx(templateSheets())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'nongdan-mau-nhap.xlsx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Đã tải file mẫu. Ghi số liệu vào rồi chọn lại file ở đây.');
}
