// @ts-check
// Gửi công thức pha, ghi chú sổ tay cho nhà khác (qua Zalo, Messenger), và dán tin nhận được vào app.
// Dùng thử 29/12/2026 (tổ 5 nhà): anh Tư có công thức phun rệp sáp hay mà không có cách gửi; phải gõ lại vào
// "Hỏi trong nhóm", bài thành câu hỏi và giá thuốc bị xoá. Nhà nhận cũng phải gõ tay lại thành công thức.
import { S, TASKS, CROPS, byId, save, sorted, taskName, cropName, itemAvg } from './store.js';
import { esc, uid, num, money, toNum, today, sum } from './util.js';
import { sheet, closeSheet, toast } from './ui.js';
import { scrubNames, nameLeaks } from './groups.js';
import { copyText, safeUrl } from './ask.js';

const TAIL_R = '(Gửi từ Nongdan. Muốn lưu vào app: mở Công thức › Dán công thức, dán cả tin này.)';
const TAIL_N = '(Gửi từ Nongdan. Muốn lưu vào app: mở Cẩm nang › Sổ tay › Dán ghi chú, dán cả tin này.)';
const norm = s => String(s || '').toLocaleLowerCase('vi').normalize('NFC').replace(/\s+/g, ' ').trim();
const unitOf = r => r.unit || 'bình';

/** Chữ gửi đi của một công thức. price: kèm tiền ước tính theo giá mua của nhà mình */
export function recipeText(r, price = false) {
  const lines = (r.lines || []).map(l => { const it = byId('items', l.itemId); return it ? `- ${it.name}: ${num(l.qty)} ${it.unit || ''}`.trim() : ''; }).filter(Boolean);
  const cost = sum(r.lines || [], l => toNum(l.qty) * itemAvg(l.itemId));
  return [
    `Công thức "${r.name}" (${taskName(r.task || 'khac').toLowerCase()}), cho mỗi ${unitOf(r)}:`,
    ...lines,
    r.note ? `Ghi chú: ${scrubNames(r.note)}` : '',
    price && cost > 0 ? `Nhà em mua hết khoảng ${money(cost)} mỗi ${unitOf(r)}.` : '',
    TAIL_R
  ].filter(Boolean).join('\n');
}
/** Chữ gửi đi của một ghi chú sổ tay */
export function noteText(n) {
  const u = safeUrl(n.url);
  return [`Kinh nghiệm: ${scrubNames(n.title || 'Ghi chú')}${n.crop && CROPS[n.crop] ? ` (${cropName(n.crop)})` : ''}`, scrubNames(n.summary || ''), u ? `Đọc thêm: ${u}` : '', TAIL_N].filter(Boolean).join('\n');
}

/** Đọc tin công thức dán vào. Trả về null khi không thấy công thức */
export function parseRecipe(text) {
  const ls = String(text || '').split(/\r?\n/).map(x => x.trim());
  const i = ls.findIndex(x => /^Công thức\s+["“].+["”]/i.test(x));
  if (i < 0) return null;
  const h = ls[i].match(/^Công thức\s+["“](.+?)["”]\s*(?:\(([^)]*)\))?\s*(?:,\s*cho mỗi\s+(.+?))?:?$/i);
  if (!h) return null;
  const task = TASKS.find(t => norm(t.name) === norm(h[2]))?.id || 'khac';
  const lines = [];
  let note = '';
  for (const x of ls.slice(i + 1)) {
    const m = x.match(/^[-•*]\s*(.+?)\s*:\s*([\d.,]+)\s*(.*)$/);
    if (m) { lines.push({ name: m[1].trim(), qty: toNum(m[2]), unit: m[3].trim() }); continue; }
    const g = x.match(/^Ghi chú\s*:\s*(.+)$/i);
    if (g) note = g[1].trim();
  }
  if (!lines.length) return null;
  return { name: h[1].trim().slice(0, 80), task, unit: (h[3] || 'bình').trim().slice(0, 40), lines: lines.filter(l => l.qty > 0), note: note.slice(0, 500) };
}
/** Đọc tin ghi chú dán vào */
export function parseNote(text) {
  const ls = String(text || '').split(/\r?\n/).map(x => x.trim()).filter(x => x && !/^\(Gửi từ Nongdan/.test(x));
  const i = ls.findIndex(x => /^Kinh nghiệm\s*:/i.test(x));
  if (i < 0) return null;
  const h = ls[i].replace(/^Kinh nghiệm\s*:\s*/i, '');
  const c = h.match(/\(([^)]+)\)\s*$/);
  const crop = c ? Object.keys(CROPS).find(k => norm(CROPS[k].name) === norm(c[1])) || '' : '';
  const rest = ls.slice(i + 1);
  const url = safeUrl((rest.find(x => /^Đọc thêm\s*:/i.test(x)) || '').replace(/^Đọc thêm\s*:\s*/i, ''));
  const title = (crop ? h.slice(0, c.index).trim() : h).slice(0, 120);
  return { title, crop, url, summary: rest.filter(x => !/^Đọc thêm\s*:/i.test(x)).join('\n').slice(0, 2000) };
}

// Món trong kho trùng tên (và đơn vị) với dòng công thức nhận được; không có thì sẽ thêm món mới
const kindOf = task => task === 'phun' ? 'thuoc' : task === 'bon' ? 'phan' : 'vattu';
const findItem = l => S.items.find(it => norm(it.name) === norm(l.name) && (!l.unit || norm(it.unit) === norm(l.unit))) || S.items.find(it => norm(it.name) === norm(l.name));

/** Hộp gửi: xem đúng chữ, sửa được, rồi chia sẻ qua Zalo hay chép */
export function openShare(kind, rec) {
  let price = false, text = kind === 'recipe' ? recipeText(rec) : noteText(rec);
  const b = sheet(kind === 'recipe' ? 'Gửi công thức cho nhà khác' : 'Gửi ghi chú cho nhà khác');
  const warn = () => { const w = nameLeaks(text); return w.length ? `Tin còn có ${esc(w.join(', '))}. Xoá đi nếu không muốn nhà khác thấy.` : 'App đã bỏ tên lô, tên người làm, đại lý, số điện thoại.'; };
  const draw = () => {
    b.innerHTML = `
    <p class="note">Gửi qua Zalo, Messenger cho nhà quen. Nhà nhận cũng dùng Nongdan thì dán tin vào app là có ${kind === 'recipe' ? 'công thức' : 'ghi chú'}, không phải gõ lại.</p>
    ${kind === 'recipe' ? `<label class="check"><input type="checkbox" id="rs-price"${price ? ' checked' : ''}> Kèm tiền mua (nhà mình hết bao nhiêu mỗi ${esc(unitOf(rec))})</label>` : ''}
    <label><span>Tin sẽ gửi (đúng chữ này, sửa được)</span><textarea id="rs-text" rows="9">${esc(text)}</textarea></label>
    <p class="small muted" id="rs-warn">${warn()}</p>
    <div class="sh-foot"><button type="button" class="btn" data-rscopy>Chép</button><button type="button" class="btn pri" data-rsshare>Chia sẻ</button></div>`;
  };
  draw();
  b.oninput = e => { if (e.target.id === 'rs-text') { text = e.target.value; b.querySelector('#rs-warn').innerHTML = warn(); } };
  b.onchange = e => { if (e.target.id === 'rs-price') { price = e.target.checked; text = recipeText(rec, price); draw(); } };
  b.onclick = async e => {
    if (e.target.closest('[data-rscopy]')) return toast(copyText(text, b) ? 'Đã chép. Mở Zalo, giữ tay vào ô nhắn và chọn Dán.' : 'Máy chưa cho chép. Giữ ngón tay trên chữ để chép.');
    if (!e.target.closest('[data-rsshare]')) return;
    copyText(text, b);
    if (!navigator.share) return toast('Máy này không có nút chia sẻ. Đã chép: mở Zalo và chọn Dán.');
    try { await navigator.share({ text }); } catch (err) { if (err?.name !== 'AbortError') toast('Không mở được bảng chia sẻ. Đã chép: mở Zalo và chọn Dán.'); }
  };
}

/** Hộp dán tin nhận được: xem trước rồi lưu thành công thức (thêm món chưa có vào kho) hay ghi chú */
export function openPaste(kind) {
  const b = sheet(kind === 'recipe' ? 'Dán công thức nhận được' : 'Dán ghi chú nhận được', `
    <p class="note">Dán nguyên tin nhà khác gửi từ Nongdan qua Zalo, Messenger.</p>
    <label><span>Tin nhận được</span><textarea id="rp-text" rows="7" placeholder="${kind === 'recipe' ? 'Công thức &quot;…&quot; (phun thuốc), cho mỗi phuy 200 lít: …' : 'Kinh nghiệm: … '}"></textarea></label>
    <div id="rp-pre" class="small"></div>
    <div class="sh-foot"><button type="button" class="btn pri" data-rpsave>Lưu</button></div>`);
  let got = null;
  b.oninput = () => {
    const t = b.querySelector('#rp-text').value;
    got = kind === 'recipe' ? parseRecipe(t) : parseNote(t);
    const pre = b.querySelector('#rp-pre');
    if (!got) { pre.innerHTML = t.trim() ? '<p class="warn-text">Chưa đọc được. Dán cả tin, kể cả dòng đầu.</p>' : ''; return; }
    if (kind === 'recipe') {
      const g = /** @type {any} */ (got);
      const fresh = g.lines.filter(l => !findItem(l));
      pre.innerHTML = `<p><b>${esc(g.name)}</b> · ${esc(taskName(g.task))} · cho mỗi ${esc(g.unit)}</p><ul class="plain">${g.lines.map(l => `<li>${esc(l.name)}: ${num(l.qty)} ${esc(l.unit)}${findItem(l) ? '' : ' <span class="badge">món mới</span>'}</li>`).join('')}</ul>${fresh.length ? `<p class="note">${fresh.length} món chưa có trong kho sẽ được thêm vào Kho (chưa có hàng, chưa có giá).</p>` : ''}`;
    } else {
      const g = /** @type {any} */ (got);
      pre.innerHTML = `<p><b>${esc(g.title)}</b>${g.crop ? ' · ' + esc(cropName(g.crop)) : ''}</p><p>${esc(g.summary).slice(0, 300)}</p>`;
    }
  };
  b.onclick = async e => {
    if (!e.target.closest('[data-rpsave]')) return;
    if (!got) return toast('Chưa đọc được tin. Dán cả tin nhận được.');
    const g = /** @type {any} */ (got);
    if (kind === 'note') { await save('notes', { id: uid(), date: today(), crop: g.crop, plotIds: [], title: g.title, summary: g.summary, url: g.url, q: '' }); closeSheet(); return toast('Đã lưu vào sổ tay'); }
    const lines = [];
    for (const l of g.lines) {
      let it = findItem(l);
      if (!it) { it = { id: uid(), name: l.name.slice(0, 80), kind: kindOf(g.task), unit: (l.unit || '').slice(0, 20), min: 0 }; await save('items', it); }
      lines.push({ itemId: it.id, qty: l.qty });
    }
    const name = sorted('recipes').some(r => norm(r.name) === norm(g.name)) ? `${g.name} (nhận)` : g.name;
    await save('recipes', { id: uid(), name, task: g.task, unit: g.unit, lines, note: g.note });
    closeSheet(); toast(`Đã lưu công thức "${name}"`);
  };
}
