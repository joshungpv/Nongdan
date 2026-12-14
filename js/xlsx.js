// @ts-check
// Đọc file Excel (.xlsx), CSV và chữ dán từ bảng tính ngay trong trình duyệt, không cần mạng, không thư viện ngoài.
// Ghi được file Excel mẫu đơn giản để bà con tải về.
// Kết quả đọc: [{ name, rows: [[ô, ô, …], …] }]. Ô ngày trong Excel trả về dạng 'YYYY-MM-DD'.

const MAX_ROWS = 5000;

// ---------- Giải nén zip (file .xlsx là một file zip) ----------
async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này chưa đọc được file Excel. Hãy cập nhật trình duyệt, hoặc lưu file thành CSV.');
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

async function unzip(buf) {
  const b = new Uint8Array(buf), v = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Không đọc được file. File có đúng là Excel (.xlsx) không?');
  const n = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = {};
  const dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
    files[name] = { method, csize, off };
    p += 46 + nl + xl + cl;
  }
  return async name => {
    const f = files[name] || files[Object.keys(files).find(k => k.toLowerCase() === name.toLowerCase())];
    if (!f) return null;
    const start = f.off + 30 + v.getUint16(f.off + 26, true) + v.getUint16(f.off + 28, true);
    const raw = b.subarray(start, start + f.csize);
    const data = f.method === 0 ? raw : f.method === 8 ? await inflate(raw) : null;
    if (!data) throw new Error('File Excel nén theo kiểu chưa hỗ trợ. Hãy lưu lại file bằng Excel hoặc tải về từ Google Sheets.');
    return dec.decode(data);
  };
}

const xml = s => new DOMParser().parseFromString(s, 'application/xml');
const tags = (el, t) => [...el.getElementsByTagNameNS('*', t)];
const attr = (el, a) => el.getAttribute(a) ?? el.getAttributeNS?.('*', a);
const textOf = el => tags(el, 't').map(t => t.textContent).join('');

// Số ngày kiểu Excel sang 'YYYY-MM-DD'
export function serialToDate(n, date1904 = false) {
  const ms = Math.round((+n + (date1904 ? 1462 : 0)) * 864e5) + Date.UTC(1899, 11, 30);
  const d = new Date(ms);
  return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

const DATE_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47]);
const isDateFormat = code => { const c = String(code || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '').toLowerCase(); return /[dy]/.test(c); };
const colIndex = ref => { let n = 0; for (const ch of String(ref).replace(/\d+/g, '')) n = n * 26 + ch.toUpperCase().charCodeAt(0) - 64; return n - 1; };

export async function readXlsx(buf) {
  const get = await unzip(buf);
  const wbText = await get('xl/workbook.xml');
  if (!wbText) throw new Error('Không thấy bảng tính trong file. File có đúng là Excel (.xlsx) không?');
  const wb = xml(wbText);
  const date1904 = tags(wb, 'workbookPr').some(e => ['1', 'true'].includes(attr(e, 'date1904')));
  const rels = {};
  const relText = await get('xl/_rels/workbook.xml.rels');
  if (relText) for (const r of tags(xml(relText), 'Relationship')) rels[attr(r, 'Id')] = attr(r, 'Target');
  const shared = [];
  const ss = await get('xl/sharedStrings.xml');
  if (ss) for (const si of tags(xml(ss), 'si')) shared.push(textOf(si));
  const dateStyle = [];
  const st = await get('xl/styles.xml');
  if (st) {
    const sx = xml(st), custom = {};
    for (const f of tags(sx, 'numFmt')) custom[+attr(f, 'numFmtId')] = attr(f, 'formatCode');
    const xfs = tags(sx, 'cellXfs')[0];
    if (xfs) for (const xf of [...xfs.children].filter(e => e.localName === 'xf')) {
      const id = +attr(xf, 'numFmtId') || 0;
      dateStyle.push(DATE_IDS.has(id) || (custom[id] && isDateFormat(custom[id])));
    }
  }
  const sheets = [];
  for (const s of tags(wb, 'sheet')) {
    const rid = s.getAttribute('r:id') || [...s.attributes].find(a => a.localName === 'id')?.value;
    let target = rels[rid] || '';
    target = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    const text = target && await get(target);
    if (!text) continue;
    const rows = [];
    for (const r of tags(xml(text), 'row')) {
      const ri = (+attr(r, 'r') || rows.length + 1) - 1;
      if (ri >= MAX_ROWS) break;
      const row = [];
      for (const c of [...r.children].filter(e => e.localName === 'c')) {
        const ci = attr(c, 'r') ? colIndex(attr(c, 'r')) : row.length;
        const t = attr(c, 't'), vEl = tags(c, 'v')[0], raw = vEl ? vEl.textContent : '';
        /** @type {string|number} */
        let val = '';
        if (t === 's') val = shared[+raw] ?? '';
        else if (t === 'inlineStr') val = textOf(c);
        else if (t === 'str' || t === 'e') val = raw;
        else if (t === 'b') val = raw === '1' ? 'TRUE' : 'FALSE';
        else if (raw !== '') val = dateStyle[+attr(c, 's') || 0] ? serialToDate(raw, date1904) : +raw;
        row[ci] = val;
      }
      rows[ri] = [...row].map(x => x ?? '');
    }
    sheets.push({ name: attr(s, 'name') || `Trang ${sheets.length + 1}`, rows: [...rows].map(r => r || []) });
  }
  if (!sheets.length) throw new Error('File không có trang tính nào đọc được.');
  return sheets;
}

// ---------- CSV và chữ dán ----------
export function parseDelimited(text, sep) {
  text = String(text || '').replace(/^\uFEFF/, '');
  if (!sep) {
    const first = text.split(/\r?\n/, 1)[0];
    const count = ch => first.split(ch).length - 1;
    sep = ['\t', ';', ','].sort((a, b) => count(b) - count(a))[0];
    if (!count(sep)) sep = ',';
  }
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && cell === '') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
      if (rows.length >= MAX_ROWS) break;
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => r.map(c => c.trim()));
}

export function decodeText(buf) {
  const u = new TextDecoder('utf-8').decode(buf);
  if (!u.includes('�')) return u;
  try { return new TextDecoder('windows-1258').decode(buf); } catch (e) { return u; }
}

// Đọc file người dùng chọn
export async function readFile(file) {
  const name = file.name || '';
  const ext = name.toLowerCase().split('.').pop();
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 8));
  if (ext === 'xls' || (head[0] === 0xD0 && head[1] === 0xCF)) {
    throw new Error('File .xls là kiểu Excel cũ. Mở file bằng Excel rồi chọn Lưu thành, kiểu .xlsx (hoặc CSV), rồi chọn lại file mới.');
  }
  if (head[0] === 0x50 && head[1] === 0x4B) return readXlsx(buf);
  if (['xlsx', 'xlsm'].includes(ext)) throw new Error('Không đọc được file Excel này. Thử mở bằng Excel rồi lưu lại.');
  return [{ name: name.replace(/\.[^.]+$/, '') || 'Trang 1', rows: parseDelimited(decodeText(buf)) }];
}

// ---------- Ghi file Excel mẫu ----------
let crcTable;
function crc32(b) {
  if (!crcTable) { crcTable = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zip(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), nb);
    off += 30 + nb.length + data.length;
  }
  const size = central.reduce((a, x) => a + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xesc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

// sheets: [{ name, rows, widths }], dòng đầu là tiêu đề (in đậm)
export function writeXlsx(sheets) {
  const sheetXml = s => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${s.rows[0].map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${(s.widths || [])[i] || 16}" customWidth="1"/>`).join('')}</cols>
<sheetData>${s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v === '' || v == null ? '' : typeof v === 'number'
    ? `<c r="${colName(ci)}${ri + 1}"${ri ? '' : ' s="1"'}><v>${v}</v></c>`
    : `<c r="${colName(ci)}${ri + 1}" t="inlineStr"${ri ? '' : ' s="1"'}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xesc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)])
  ]);
}
