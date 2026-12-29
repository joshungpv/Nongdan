// Hỏi Google, Claude, Gemini với câu hỏi điền sẵn theo việc đang làm, và Sổ tay: lưu lại bài hay đọc được.
// Không dùng khoá API, app không gửi dữ liệu vườn đi đâu: Google chỉ nhận câu hỏi người dùng thấy và sửa được;
// với Claude, Gemini, app chỉ chép câu hỏi vào máy, người dùng tự dán và bấm gửi.
import { S, CROPS, byId, sorted, save, remove, taskName, cropName } from './store.js';
import { $, esc, uid, today, fmtDate } from './util.js';
import { ask, toast, chip, opt, parkToast } from './ui.js';
import { openGroupPost } from './groups.js';
import { openShare } from './recipeShare.js';
import { openPhotoAsk } from './askPhoto.js';

// ---------- Câu hỏi ----------
const lower = s => String(s || '').trim().toLowerCase();
const cropWord = c => c && c !== 'khac' && CROPS[c] ? lower(cropName(c)) : '';

// Cây của các lô đã chọn: lấy cây đầu tiên tìm được, không có lô thì lấy cây của lô đầu tiên trong vườn
export function cropOf(plotIds = []) {
  const ps = plotIds.map(id => byId('plots', id)).filter(Boolean);
  return (ps.find(p => p.crop) || sorted('plots')[0] || {}).crop || '';
}

const ENDS = { tuoi: 'tưới bao nhiêu nước', bon: 'bón phân gì liều lượng bao nhiêu', phun: 'phun thuốc gì liều lượng', cat: 'cắt tỉa thế nào', co: 'làm cỏ cách nào', thu: 'thu hoạch thế nào', khac: 'cần làm gì' };

// ctx: { crop, stage, type, items: [tên vật tư], month, text }
export function buildQuery(ctx = {}) {
  const parts = [cropWord(ctx.crop)];
  if (ctx.stage) parts.push('giai đoạn ' + lower(ctx.stage));
  if (ctx.month) parts.push('tháng ' + ctx.month);
  const items = (ctx.items || []).filter(Boolean).slice(0, 2);
  if (items.length) parts.push(items.join(', '));
  if (ctx.text) parts.push(lower(ctx.text));
  if (ctx.type) parts.push(items.length && ctx.type === 'phun' ? 'phun liều lượng thế nào' : items.length && ctx.type === 'bon' ? 'bón liều lượng bao nhiêu' : ENDS[ctx.type] || ENDS.khac);
  else parts.push('cần làm gì');
  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

export const googleUrl = q => 'https://www.google.com/search?q=' + encodeURIComponent(q) + '&hl=vi';

// Chỉ nhận đường link http, https. Không có "https://" thì tự thêm.
export function safeUrl(u) {
  let s = String(u || '').trim();
  if (!s) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
  try {
    const x = new URL(s);
    return (x.protocol === 'https:' || x.protocol === 'http:') && x.hostname.includes('.') ? x.href : '';
  } catch (e) { return ''; }
}
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

// ---------- Hộp riêng, nằm trên biểu mẫu đang mở nên không làm mất ca làm đang ghi ----------
export function panel(title) {
  let d = $('#panel');
  if (!d) { d = document.createElement('dialog'); d.id = 'panel'; d.setAttribute('aria-label', title); document.body.append(d); }
  parkToast();
  d.innerHTML = `<div class="sh-head"><h2>${esc(title)}</h2><button type="button" class="icon" data-pclose aria-label="Đóng">✕</button></div><div class="sh-body"></div>`;
  d.querySelector('[data-pclose]').onclick = () => d.close();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  return d.querySelector('.sh-body');
}
export const closePanel = () => { const d = $('#panel'); if (d?.open) d.close(); };

// ---------- Câu hỏi soạn sẵn cho Claude, Gemini (chép rồi dán, app không tự gửi gì) ----------
export const AI = {
  claude: { name: 'Claude', url: 'https://claude.ai/new' },
  gemini: { name: 'Gemini', url: 'https://gemini.google.com/app' }
};
const dmy = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
const unitOf = id => byId('items', id)?.unit || '';
const itemName = id => byId('items', id)?.name || '';

// Lô liên quan: lô đã chọn, nếu không có thì các lô trồng cây đó
function plotsFor(ctx) {
  const ps = (ctx.plotIds || []).map(id => byId('plots', id)).filter(Boolean);
  if (ps.length) return ps;
  return ctx.crop ? sorted('plots').filter(p => p.crop === ctx.crop) : [];
}
function plotLine(p) {
  const fl = S.flowers.filter(f => f.plotId === p.id && !f.done).sort((a, b) => b.date.localeCompare(a.date))[0];
  const age = fl ? Math.round((new Date(today()) - new Date(fl.date)) / 864e5) : null;
  return [p.name + ': ' + lower(cropName(p.crop)), p.trees ? `${p.trees} cây` : '', p.area || '', p.year ? `trồng năm ${p.year}` : '', age !== null ? `trái ${age} ngày tuổi (ra hoa ${dmy(fl.date)})` : ''].filter(Boolean).join(', ');
}
function recentLines(ctx, n = 6, days = 90) {
  const ids = new Set(plotsFor(ctx).map(p => p.id));
  const from = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  return [...S.shifts].filter(s => s.date >= from && (!ids.size || !s.plotIds?.length || s.plotIds.some(id => ids.has(id))))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, n).map(s => {
      const lots = (s.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'cả vườn';
      const mats = (s.materials || []).filter(l => itemName(l.itemId)).map(l => `${itemName(l.itemId)} ${String(l.qty).replace('.', ',')} ${unitOf(l.itemId)}`.trim()).join(', ');
      return `${dmy(s.date)}: ${taskName(s.type)} (${lots})${mats ? ', dùng ' + mats : ''}${s.weather ? ', trời ' + lower(s.weather) : ''}${s.note ? ', ghi chú: ' + String(s.note).replace(/\s+/g, ' ').slice(0, 120) : ''}`;
    });
}
function stockLines(n = 15) {
  return sorted('items').map(it => ({ it, q: S.moves.reduce((a, m) => m.itemId === it.id ? a + (+m.qty || 0) : a, 0) }))
    .filter(x => x.q > 0).slice(0, n).map(x => `${x.it.name}: còn ${String(Math.round(x.q * 100) / 100).replace('.', ',')} ${x.it.unit || ''}`.trim());
}

// Các phần thông tin người dùng chọn gửi kèm
export function aiParts(ctx) {
  const ps = plotsFor(ctx);
  return [
    { k: 'crop', label: 'Cây trồng', on: true, lines: ctx.crop ? [cropName(ctx.crop)] : [...new Set(ps.map(p => cropName(p.crop)))] },
    { k: 'stage', label: 'Giai đoạn', on: true, lines: ctx.stage ? [ctx.stage + (ctx.when ? ` (${ctx.when})` : '')] : [] },
    { k: 'plots', label: 'Lô', on: true, lines: ps.map(plotLine) },
    { k: 'recent', label: 'Việc làm gần đây', on: true, lines: recentLines(ctx) },
    { k: 'stock', label: 'Kho đang có', on: false, lines: stockLines() }
  ].filter(x => x.lines.length);
}

export function buildPrompt(q, parts, on) {
  const pick = parts.filter(x => on[x.k]);
  const one = x => x.lines.length === 1 && x.k !== 'recent' && x.k !== 'stock' ? `- ${x.label}: ${x.lines[0]}` : `- ${x.label}:\n${x.lines.map(l => '  + ' + l).join('\n')}`;
  return [
    'Tôi là nông dân, nhờ bạn tư vấn giúp.',
    '',
    'Câu hỏi: ' + (String(q || '').trim() || 'Vườn của tôi lúc này cần làm gì?'),
    ...(pick.length ? ['', `Thông tin vườn của tôi (hôm nay ${dmy(today())}):`, ...pick.map(one)] : ['', `Hôm nay là ${dmy(today())}.`]),
    '',
    'Cách trả lời:',
    '- Trả lời ngắn gọn, dễ hiểu, chia thành từng bước cụ thể, dùng từ ngữ quen thuộc của nhà nông.',
    '- Nếu thiếu thông tin quan trọng (vùng trồng, tuổi cây, tình trạng đất) thì hỏi lại tôi trước.',
    '- Với thuốc bảo vệ thực vật và phân bón: nhắc tôi kiểm tra liều lượng và thời gian cách ly trên nhãn sản phẩm, hoặc hỏi cán bộ khuyến nông địa phương trước khi dùng.'
  ].join('\n');
}

// Chép chữ vào bộ nhớ máy. Gọi ngay trong lúc bấm để trình duyệt cho phép.
// Dùng cả hai cách: cách cũ (chọn chữ rồi chép) chạy ngay, cách mới chạy sau.
export function copyText(text, host = document.body) {
  let ok;
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
  host.append(t);
  try { t.select(); t.setSelectionRange(0, text.length); ok = !!document.execCommand?.('copy'); } catch (e) { ok = false; }
  t.remove();
  try { if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(text).catch(() => {}); ok = true; } } catch (e) { /* đã thử cách cũ */ }
  return ok;
}

// ctx như buildQuery, thêm plotIds để gửi kèm lô và Lưu vào sổ điền sẵn lô, when để gửi kèm thời điểm của giai đoạn
export function openAsk(ctx = {}) {
  const b = panel('Hỏi Google, Claude, Gemini');
  let q = ctx.q || buildQuery(ctx);
  const parts = aiParts(ctx);
  const on = Object.fromEntries(parts.map(x => [x.k, x.on]));
  let prompt = buildPrompt(q, parts, on), edited = false;
  b.innerHTML = `
    <label><span>Câu hỏi (sửa lại cho đúng ý)</span><textarea id="a-q" rows="3">${esc(q)}</textarea></label>
    <a class="btn pri" id="a-go" target="_blank" rel="noopener noreferrer" href="${esc(googleUrl(q))}">Mở Google</a>
    <fieldset class="ai"><legend>Hỏi Claude hoặc Gemini</legend>
      <p class="note">App soạn sẵn câu hỏi kèm thông tin vườn bạn chọn, chép vào máy rồi mở Claude hoặc Gemini. Bạn dán vào ô chat và bấm gửi. App không tự gửi gì đi.</p>
      ${parts.length ? `<div class="chips">${parts.map(x => `<label class="check"><input type="checkbox" data-part="${x.k}"${x.on ? ' checked' : ''}> ${esc(x.label)}</label>`).join('')}</div>` : ''}
      <details id="a-pd"><summary>Xem và sửa câu hỏi sẽ chép</summary>
        <textarea id="a-p" rows="12">${esc(prompt)}</textarea>
        <button type="button" class="btn sm ghost" data-reprompt>Soạn lại theo lựa chọn</button></details>
      <div class="row">${Object.entries(AI).map(([k, v]) => `<a class="btn" data-ai="${k}" target="_blank" rel="noopener noreferrer" href="${esc(v.url)}">Chép và mở ${v.name}</a>`).join('')}</div>
    </fieldset>
    <fieldset class="ai"><legend>Hỏi sâu bệnh qua ảnh</legend>
      <p class="note">Chụp lá, gốc, rễ chỗ bị bệnh. App soạn câu hỏi kèm lô, tuổi cây, thời tiết, lần phun gần nhất rồi gửi ảnh sang Claude hoặc Gemini. Chỉ là gợi ý, hỏi khuyến nông trước khi phun.</p>
      <button type="button" class="btn" data-photoask>Chụp ảnh hỏi sâu bệnh</button>
    </fieldset>
    <fieldset class="ai"><legend>Hỏi bà con trong nhóm</legend>
      <p class="note">Soạn sẵn bài hỏi kèm ảnh để đăng vào nhóm Facebook, Zalo. App bỏ tên lô, tên người, số tiền trước khi chia sẻ.</p>
      <button type="button" class="btn" data-fb>Hỏi trong nhóm Facebook, Zalo</button>
    </fieldset>
    <p class="note">Cần có mạng. Đọc được câu trả lời hay thì quay lại đây, bấm "Lưu vào sổ" để mùa sau mở lại là có, không cần mạng.</p>
    <div class="sh-foot"><button type="button" class="btn" data-pclose2>Đóng</button><button type="button" class="btn" data-save>Lưu vào sổ</button></div>`;
  const go = b.querySelector('#a-go'), pa = b.querySelector('#a-p');
  const remake = () => { if (!edited) { prompt = buildPrompt(q, parts, on); pa.value = prompt; } };
  b.querySelector('#a-q').addEventListener('input', e => { q = e.target.value; go.href = googleUrl(q.trim() || buildQuery(ctx)); remake(); });
  pa.addEventListener('input', () => { prompt = pa.value; edited = true; });
  b.addEventListener('change', e => { const k = e.target.dataset.part; if (k) { on[k] = e.target.checked; remake(); } });
  go.addEventListener('click', e => { if (!q.trim()) { e.preventDefault(); toast('Nhập câu hỏi trước'); } });
  b.onclick = e => {
    const ai = e.target.closest('[data-ai]');
    if (ai) {
      const ok = copyText(prompt, b);
      if (!ok) { e.preventDefault(); b.querySelector('#a-pd').open = true; pa.focus(); pa.select(); toast('Máy chưa cho chép tự động. Giữ ngón tay trên câu hỏi để chép, rồi bấm lại.'); return; }
      toast(`Đã chép câu hỏi, dán vào ${AI[ai.dataset.ai].name} để hỏi`);
      return;
    }
    if (e.target.closest('[data-reprompt]')) { edited = false; remake(); return; }
    if (e.target.closest('[data-pclose2]')) return closePanel();
    if (e.target.closest('[data-photoask]')) return openPhotoAsk({ plotIds: ctx.plotIds, crop: ctx.crop || cropOf(ctx.plotIds) });
    if (e.target.closest('[data-fb]')) return openGroupPost({ ...ctx, q: q.trim() || buildQuery(ctx) });
    if (e.target.closest('[data-save]')) openNote(null, { crop: ctx.crop || cropOf(ctx.plotIds), plotIds: ctx.plotIds || [], q: q.trim() });
  };
}

// ---------- Sổ tay ----------
export function openNote(existing, preset = {}) {
  const isNew = !existing;
  const n = existing ? structuredClone(existing) : { id: uid(), date: today(), crop: preset.crop || '', plotIds: [...(preset.plotIds || [])], title: preset.q || '', summary: '', url: '', q: preset.q || '' };
  const b = panel(isNew ? 'Lưu vào sổ tay' : 'Sửa ghi chú');
  const plots = sorted('plots');
  function draw() {
    b.innerHTML = `
    <div class="g2"><label><span>Cây</span><select data-k="crop"><option value="">Chung cho cả vườn</option>${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, n.crop)).join('')}</select></label>
      <label><span>Ngày</span><input type="date" data-k="date" value="${esc(n.date)}"></label></div>
    ${plots.length ? `<fieldset><legend>Lô</legend><div class="chips">${chip('data-plot', '', 'Cả vườn', !n.plotIds.length)}${plots.map(p => chip('data-plot', p.id, p.name, n.plotIds.includes(p.id))).join('')}</div></fieldset>` : ''}
    <label><span>Tiêu đề</span><input data-k="title" value="${esc(n.title)}" placeholder="VD: Bón phân cà phê đợt cuối mùa mưa"></label>
    <label><span>Tóm tắt điều mình rút ra</span><textarea data-k="summary" rows="6" placeholder="Ghi ngắn: làm gì, liều bao nhiêu, lưu ý gì. Có thể dán đoạn hay từ bài đọc.">${esc(n.summary)}</textarea></label>
    <label><span>Đường link bài đọc</span><input data-k="url" inputmode="url" value="${esc(n.url)}" placeholder="${preset.fromGroup ? 'Dán link bài viết Facebook (bấm ... › Sao chép liên kết)' : 'Dán link bài viết (không bắt buộc)'}"></label>
    <div class="sh-foot">${isNew ? '' : '<button type="button" class="btn danger" data-del>Xoá</button><button type="button" class="btn" data-nsend>Gửi cho nhà khác</button>'}<button type="button" class="btn" data-pclose2>Thôi</button><button type="button" class="btn pri" data-save>Lưu</button></div>`;
  }
  draw();
  b.oninput = b.onchange = e => { const k = e.target.dataset.k; if (k) n[k] = e.target.value; };
  b.onclick = async e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.plot !== undefined) {
      const id = t.dataset.plot;
      n.plotIds = !id ? [] : n.plotIds.includes(id) ? n.plotIds.filter(x => x !== id) : [...n.plotIds, id];
      b.querySelectorAll('[data-plot]').forEach(x => x.setAttribute('aria-pressed', x.dataset.plot ? n.plotIds.includes(x.dataset.plot) : !n.plotIds.length));
      return;
    }
    if (t.hasAttribute('data-pclose2')) return closePanel();
    if (t.hasAttribute('data-nsend')) { closePanel(); return openShare('note', existing); }
    if (t.hasAttribute('data-del')) {
      if (await ask(`Xoá ghi chú "${n.title || 'không tên'}" khỏi sổ tay?`)) { await remove('notes', n.id); closePanel(); toast('Đã xoá'); }
      return;
    }
    if (t.hasAttribute('data-save')) {
      n.title = n.title.trim(); n.summary = n.summary.trim();
      const raw = String(n.url || '').trim();
      n.url = safeUrl(raw);
      if (raw && !n.url) return toast('Đường link chưa đúng. Dán lại link bắt đầu bằng https://');
      if (!n.title && !n.summary) return toast('Nhập tiêu đề hoặc tóm tắt');
      if (!n.title) n.title = n.summary.split('\n')[0].slice(0, 80);
      await save('notes', n);
      closePanel();
      toast('Đã lưu vào sổ tay');
    }
  };
}

const plotText = n => n.plotIds?.length ? n.plotIds.map(id => byId('plots', id)?.name).filter(Boolean).join(', ') : '';
export const notesFor = crop => S.notes.filter(n => !crop || n.crop === crop || !n.crop).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

// Tìm không dấu, không phân biệt hoa thường
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
export function searchNotes(list, text) {
  const ws = fold(text).split(/\s+/).filter(Boolean);
  if (!ws.length) return list;
  return list.filter(n => { const h = fold([n.title, n.summary, n.q, host(n.url), plotText(n), cropName(n.crop)].join(' ')); return ws.every(w => h.includes(w)); });
}

export function noteRow(n) {
  const u = safeUrl(n.url);
  const meta = [fmtDate(n.date), n.crop ? cropName(n.crop) : '', plotText(n)].filter(Boolean).join(' · ');
  return `<li class="note-row" data-note="${esc(n.id)}">
    <div class="main"><b>${esc(n.title || 'Ghi chú')}</b><span class="small muted">${esc(meta)}</span>
    ${n.summary ? `<p class="sum">${esc(n.summary)}</p>` : ''}
    ${u ? `<a class="small" href="${esc(u)}" target="_blank" rel="noopener noreferrer">Mở bài: ${esc(host(u))}</a>` : ''}</div></li>`;
}

// Bấm vào ghi chú để sửa (trừ khi bấm link)
export function noteClick(e) {
  if (e.target.closest('a')) return false;
  const li = e.target.closest('[data-note]');
  if (!li) return false;
  const n = byId('notes', li.dataset.note);
  if (n) openNote(n);
  return true;
}
