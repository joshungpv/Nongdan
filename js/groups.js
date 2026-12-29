// @ts-check
// Hỏi trong nhóm Facebook, Zalo: app soạn sẵn bài hỏi, người dùng tự chọn nhóm và tự đăng.
// Không kết nối thẳng với Facebook (không đăng nhập, không khoá API, không máy chủ).
// Trước khi chia sẻ, app bỏ tên lô, tên vườn, tên người làm, đại lý, số tiền và số điện thoại,
// và cho người dùng xem đúng chữ, đúng ảnh sẽ chia sẻ.
import * as db from './db.js';
import { S, CROPS, byId, sorted, save, remove, cropName, taskName } from './store.js';
import { esc, uid, today } from './util.js';
import { ask, toast, opt, chip } from './ui.js';
import { panel, closePanel, safeUrl, copyText, buildQuery, openNote, cropOf } from './ask.js';

// ---------- Đường link ----------
const FB_HOSTS = /^(?:www\.|m\.|web\.|mbasic\.)?(?:facebook\.com|fb\.com)$/;
export const fbSearchUrl = q => 'https://www.facebook.com/search/posts/?q=' + encodeURIComponent(String(q || '').trim());

// Nhóm Facebook: lấy tên nhóm hoặc số nhóm trong link facebook.com/groups/...
export function fbGroupSlug(url) {
  try {
    const u = new URL(safeUrl(url));
    if (!FB_HOSTS.test(u.hostname)) return '';
    const m = u.pathname.match(/^\/groups\/([A-Za-z0-9._-]+)/);
    return m ? m[1] : '';
  } catch (e) { return ''; }
}
export const groupSearchUrl = (g, q) => {
  const slug = fbGroupSlug(g.url);
  return slug ? `https://www.facebook.com/groups/${encodeURIComponent(slug)}/search/?q=${encodeURIComponent(String(q || '').trim())}` : '';
};
export const groupKind = url => { try { const h = new URL(safeUrl(url)).hostname; return FB_HOSTS.test(h) ? 'Facebook' : /zalo\.me$|zalo\.vn$/.test(h) ? 'Zalo' : 'Nhóm'; } catch (e) { return 'Nhóm'; } };
export const groupsFor = crop => sorted('groups').filter(g => !crop || !g.crop || g.crop === crop);

// ---------- Bỏ thông tin riêng ----------
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// label: chữ đứng trước tên ("lô", "đại lý") được thay cùng tên, để "lô Sầu riêng Ri6" thành "lô", không thành "lô lô"
const nameRe = (n, label = '') => new RegExp(`(?<![\\p{L}\\p{N}])${label ? `(?:${escRe(label)}\\s+)?` : ''}${escRe(n)}(?![\\p{L}\\p{N}])`, 'giu');
// Tiền: số kèm đ, đồng, k, nghìn, tr, triệu; hoặc số có dấu chấm ngăn nghìn từ 10.000 trở lên
const MONEY = /(?<![\p{L}\p{N}])\d[\d.,]*\s*(?:vnđ|vnd|đồng|đ|nghìn|ngàn|k|triệu|tr)(?![\p{L}])|(?<![\p{L}\p{N}.,])\d{1,3}(?:[.,]\d{3}){1,}(?![\d\p{L}])/giu;
const PHONE = /(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g;

function privateNames() {
  const list = [];
  const add = (arr, label) => { for (const x of arr) { const n = String(x?.name || '').trim(); if (n.length >= 2) list.push({ n, label }); } };
  add(S.plots, 'lô'); add(S.workers, 'người làm'); add(S.dealers, 'đại lý');
  const garden = String(S.settings.gardenName || '').trim();
  if (garden.length >= 2 && garden !== 'Vườn nhà mình') list.push({ n: garden, label: 'vườn nhà' });
  return list.sort((a, b) => b.n.length - a.n.length);
}

// Bỏ tên lô, người làm, đại lý, tên vườn và số điện thoại; giữ số tiền (gửi công thức, kinh nghiệm cho nhà quen)
export function scrubNames(text) {
  let s = String(text || '');
  for (const { n, label } of privateNames()) s = s.replace(nameRe(n, label), label);
  return s.replace(PHONE, '(số điện thoại)').replace(/[ \t]{2,}/g, ' ');
}
// Trả về chữ đã bỏ tên riêng, tiền, số điện thoại
export const scrub = text => scrubNames(text).replace(MONEY, '(số tiền)').replace(/[ \t]{2,}/g, ' ');
/** Tên riêng, số điện thoại còn trong chữ (không tính tiền) */
export const nameLeaks = text => leaks(text).filter(x => x !== 'số tiền');
// Những gì còn sót trong chữ (người dùng tự gõ thêm): để nhắc trước khi chia sẻ
export function leaks(text) {
  const s = String(text || ''), out = [];
  for (const { n, label } of privateNames()) if (nameRe(n).test(s)) out.push(`${label} "${n}"`);
  if (s.match(MONEY)) out.push('số tiền');
  if (s.match(PHONE)) out.push('số điện thoại');
  return out;
}

// ---------- Bài hỏi ----------
const vnMonth = m => m ? `tháng ${m}` : '';
function treeAge(ctx) {
  const years = (ctx.plotIds || []).map(id => +byId('plots', id)?.year).filter(y => y > 1950);
  if (!years.length) return '';
  const a = new Date().getFullYear() - Math.min(...years);
  return a > 0 ? `${a} năm tuổi` : 'mới trồng';
}

// ctx: { crop, stage, type, items, month, text, q, plotIds }. ctx.mode 'share': bài chia sẻ kinh nghiệm, không phải câu hỏi
// (dùng thử 29/12/2026: anh Tư chia sẻ cách trị rệp sáp mà bài thành "Cả nhà cho em hỏi…", thêm dấu hỏi cuối câu).
export function buildPost(ctx = {}, q = '') {
  const crop = ctx.crop || cropOf(ctx.plotIds || []);
  const question = scrub(String(q || ctx.q || buildQuery(ctx)).trim());
  const facts = [
    crop && crop !== 'khac' && CROPS[crop] ? `Cây: ${cropName(crop)}${treeAge(ctx) ? ', ' + treeAge(ctx) : ''}` : '',
    ctx.stage ? `Giai đoạn: ${scrub(ctx.stage)}` : '',
    ctx.type && ctx.type !== 'khac' ? `Việc đang làm: ${taskName(ctx.type).toLowerCase()}` : '',
    (ctx.items || []).filter(Boolean).length ? `Đang dùng: ${scrub(ctx.items.filter(Boolean).slice(0, 4).join(', '))}` : '',
    `Thời điểm: ${vnMonth(ctx.month || +today().slice(5, 7))}`
  ].filter(Boolean);
  const share = ctx.mode === 'share';
  return [
    share ? 'Em chia sẻ với cả nhà chút kinh nghiệm ạ.' : 'Cả nhà cho em hỏi chút ạ.',
    '',
    question.charAt(0).toUpperCase() + question.slice(1) + (/[?.!]$/.test(question) ? '' : share ? '.' : '?'),
    '',
    ...facts.map(f => '- ' + f),
    '',
    share ? 'Nhà nào làm cách khác hay hơn thì chỉ thêm cho em với nhé!' : 'Ai có kinh nghiệm chỉ giúp em với, em cảm ơn nhiều!'
  ].join('\n');
}

// Từ khoá ngắn để tìm bài cũ: cây và vài chữ chính của câu hỏi
const STOP = new Set(['cho', 'em', 'hỏi', 'ạ', 'à', 'với', 'thì', 'là', 'có', 'không', 'nào', 'gì', 'sao', 'thế', 'bao', 'nhiêu', 'liều', 'lượng', 'cần', 'làm', 'của', 'tôi', 'mình', 'nhà', 'vườn', 'tháng', 'cách', 'nên', 'được', 'ai', 'biết', 'giúp', 'ơi', 'mọi', 'người', 'cả', 'chút', 'nhé', 'lô', 'đại', 'lý']);
export function searchWords(ctx = {}, q = '') {
  const crop = ctx.crop || cropOf(ctx.plotIds || []);
  const c = crop && crop !== 'khac' && CROPS[crop] ? cropName(crop).toLowerCase() : '';
  const words = scrub(q || ctx.q || '').toLowerCase().replace(/\(số tiền\)|\(số điện thoại\)/g, ' ').replace(/[?.,!:;()"]/g, ' ')
    .split(/\s+/).filter(w => w && !STOP.has(w) && !/^\d+$/.test(w));
  const out = [];
  if (c && !words.join(' ').includes(c)) out.push(c);
  for (const w of words) if (!out.includes(w)) out.push(w);
  return out.slice(0, 8).join(' ');
}

// ---------- Ảnh ----------
async function photoFiles(photos = []) {
  const out = [];
  let i = 0;
  for (const p of photos.slice(0, 4)) {
    const blob = p.blob || (await db.get('photos', p.id))?.blob;
    if (!blob) continue;
    i++;
    out.push({ id: p.id, blob, url: URL.createObjectURL(blob), file: typeof File === 'function' ? new File([blob], `anh-vuon-${i}.jpg`, { type: blob.type || 'image/jpeg' }) : null });
  }
  return out;
}

// ---------- Hộp Hỏi trong nhóm ----------
// ctx thêm photos: [{id, blob?}] ảnh ca làm (ảnh đã chụp trong app được thu nhỏ, không còn vị trí chụp)
export function openGroupPost(ctx = {}) {
  const b = panel('Hỏi trong nhóm Facebook, Zalo');
  let q = String(ctx.q || buildQuery(ctx)).trim();
  let text = buildPost(ctx, q), edited = false;
  let pics = [];
  const pick = new Set();
  const crop = ctx.crop || cropOf(ctx.plotIds || []);
  const draw = () => {
    const gs = groupsFor(crop);
    const kw = searchWords(ctx, q);
    const warn = leaks(text);
    b.innerHTML = `
    <p class="note">App soạn sẵn bài hỏi. Bạn bấm Chia sẻ, chọn Facebook, Zalo hay Messenger, chọn nhóm rồi tự đăng. App không tự đăng gì và không cần đăng nhập Facebook.</p>
    <div class="chips" id="g-mode">${chip('data-gmode', 'ask', 'Hỏi bà con', ctx.mode !== 'share')}${chip('data-gmode', 'share', 'Chia sẻ kinh nghiệm', ctx.mode === 'share')}</div>
    <label><span>${ctx.mode === 'share' ? 'Điều muốn chia sẻ' : 'Câu hỏi'}</span><textarea id="g-q" rows="2">${esc(q)}</textarea></label>
    <label><span>Bài sẽ chia sẻ (đúng chữ này, sửa được)</span><textarea id="g-text" rows="9">${esc(text)}</textarea></label>
    <p class="small ${warn.length ? 'warn-text' : 'muted'}" id="g-warn">${warn.length ? `Bài còn có ${esc(warn.join(', '))}. Xoá đi nếu không muốn người lạ thấy.` : 'App đã bỏ tên lô, tên người làm, đại lý, số tiền và số điện thoại. Chỉ giữ thông tin về cây.'}</p>
    ${pics.length ? `<fieldset><legend>Ảnh gửi kèm</legend><div class="share-pics">${pics.map(p => `<label class="pic"><img src="${p.url}" alt="Ảnh ca làm"><span><input type="checkbox" data-pic="${esc(p.id)}"${pick.has(p.id) ? ' checked' : ''}> Gửi ảnh này</span></label>`).join('')}</div></fieldset>` : ''}
    <div class="row"><button type="button" class="btn pri" data-share>Chia sẻ${pick.size ? ` kèm ${pick.size} ảnh` : ''}</button><button type="button" class="btn" data-copy>Chép bài</button></div>
    <p class="small muted">Facebook thường không tự điền chữ khi chia sẻ. App chép sẵn bài vào máy: trong ô viết bài, giữ ngón tay và chọn Dán.</p>
    <fieldset><legend>Nhóm của tôi</legend>
      ${gs.length ? `<ul class="list groups">${gs.map(g => `<li><div class="main"><b>${esc(g.name)}</b><span class="small muted">${esc(groupKind(g.url))}${g.crop ? ' · ' + esc(cropName(g.crop)) : ''}</span></div>
        <div class="row"><a class="btn sm" data-gopen="${esc(g.id)}" href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener noreferrer">Chép bài và mở nhóm</a>${groupSearchUrl(g, kw) ? `<a class="btn sm ghost" href="${esc(groupSearchUrl(g, kw))}" target="_blank" rel="noopener noreferrer">Tìm bài cũ trong nhóm</a>` : ''}</div></li>`).join('')}</ul>` : '<p class="small muted">Chưa lưu nhóm nào. Lưu link vài nhóm hay vào để bấm một lần là mở đúng nhóm.</p>'}
      <button type="button" class="btn sm" data-addgroup>+ Thêm nhóm</button>
    </fieldset>
    <fieldset><legend>Tìm bài cũ</legend>
      <p class="small muted">Nhiều câu đã có người hỏi rồi. Tìm với từ khoá:</p>
      <input id="g-kw" value="${esc(kw)}" aria-label="Từ khoá tìm trên Facebook">
      <a class="btn" id="g-search" href="${esc(fbSearchUrl(kw))}" target="_blank" rel="noopener noreferrer">Tìm trên Facebook</a>
    </fieldset>
    <div class="sh-foot"><button type="button" class="btn" data-pclose2>Đóng</button><button type="button" class="btn" data-savepost>Lưu bài hay vào Sổ tay</button></div>`;
  };
  draw();
  photoFiles(ctx.photos || []).then(list => { pics = list; for (const p of pics) pick.add(p.id); if (b.isConnected && pics.length) draw(); });

  const chosenFiles = () => pics.filter(p => pick.has(p.id) && p.file).map(p => p.file);
  const copy = () => copyText(text, b);
  b.oninput = e => {
    const t = e.target;
    if (t.id === 'g-q') { q = t.value; if (!edited) { text = buildPost(ctx, q); b.querySelector('#g-text').value = text; } updateWarn(); b.querySelector('#g-kw').value = searchWords(ctx, q); updateSearch(); }
    if (t.id === 'g-text') { text = t.value; edited = true; updateWarn(); }
    if (t.id === 'g-kw') updateSearch();
  };
  const updateWarn = () => {
    const w = leaks(text), el = b.querySelector('#g-warn');
    el.className = 'small ' + (w.length ? 'warn-text' : 'muted');
    el.textContent = w.length ? `Bài còn có ${w.join(', ')}. Xoá đi nếu không muốn người lạ thấy.` : 'App đã bỏ tên lô, tên người làm, đại lý, số tiền và số điện thoại. Chỉ giữ thông tin về cây.';
  };
  const updateSearch = () => { const kw = b.querySelector('#g-kw').value; b.querySelector('#g-search').href = fbSearchUrl(kw); };
  b.onchange = e => {
    const id = e.target.dataset.pic;
    if (id) { if (e.target.checked) pick.add(id); else pick.delete(id); const s = b.querySelector('[data-share]'); s.textContent = 'Chia sẻ' + (pick.size ? ` kèm ${pick.size} ảnh` : ''); }
  };
  b.onclick = async e => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.gmode) { ctx = { ...ctx, mode: t.dataset.gmode }; if (!edited) text = buildPost(ctx, q); return draw(); }
    if (t.matches('[data-copy]')) { toast(copy() ? 'Đã chép bài. Mở nhóm, giữ tay vào ô viết bài và chọn Dán.' : 'Máy chưa cho chép. Giữ ngón tay trên bài để chép.'); return; }
    if (t.matches('[data-gopen]')) { if (!safeUrl(byId('groups', t.dataset.gopen)?.url)) { e.preventDefault(); return toast('Link nhóm chưa đúng'); } copy(); toast('Đã chép bài. Trong nhóm, bấm viết bài, giữ tay vào ô và chọn Dán.'); return; }
    if (t.matches('[data-share]')) return share();
    if (t.matches('[data-addgroup]')) return openGroup(null, { crop, back: () => openGroupPost({ ...ctx, q }) });
    if (t.matches('[data-pclose2]')) return closePanel();
    if (t.matches('[data-savepost]')) return openNote(null, { crop, plotIds: ctx.plotIds || [], q, fromGroup: true });
  };

  async function share() {
    copy();
    const files = chosenFiles();
    const nav = globalThis.navigator;
    if (!nav?.share) { toast('Máy này không có nút chia sẻ. Đã chép bài: mở nhóm, bấm viết bài, chọn Dán, rồi tự thêm ảnh.'); return; }
    let data = { text };
    if (files.length) {
      if (nav.canShare?.({ files })) data = { text, files };
      else toast('Máy này chỉ chia sẻ được chữ. Ảnh thì thêm tay khi viết bài.');
    }
    try { await nav.share(data); }
    catch (err) {
      if (err?.name === 'AbortError') return;
      toast('Không mở được bảng chia sẻ. Đã chép bài: mở nhóm và chọn Dán.');
    }
  }
}

// ---------- Nhóm của tôi ----------
export function openGroup(existing, preset = {}) {
  const isNew = !existing;
  const g = existing ? structuredClone(existing) : { id: uid(), name: '', url: '', crop: preset.crop || '', note: '' };
  const b = panel(isNew ? 'Thêm nhóm hỏi đáp' : 'Sửa nhóm');
  b.innerHTML = `
    <p class="note">Mở nhóm trên Facebook hay Zalo, bấm Chia sẻ › Sao chép liên kết, rồi dán vào đây.</p>
    <label><span>Tên nhóm</span><input data-k="name" value="${esc(g.name)}" placeholder="VD: Hội trồng sầu riêng Đắk Lắk"></label>
    <label><span>Link nhóm</span><input data-k="url" inputmode="url" value="${esc(g.url)}" placeholder="https://www.facebook.com/groups/..."></label>
    <label><span>Hỏi về cây</span><select data-k="crop"><option value="">Mọi loại cây</option>${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, g.crop)).join('')}</select></label>
    <div class="sh-foot">${isNew ? '' : '<button type="button" class="btn danger" data-del>Xoá</button>'}<button type="button" class="btn" data-back>Thôi</button><button type="button" class="btn pri" data-gsave>Lưu</button></div>`;
  b.oninput = b.onchange = e => { const k = e.target.dataset.k; if (k) g[k] = e.target.value; };
  b.onclick = async e => {
    const t = e.target.closest('button');
    if (!t) return;
    const back = () => preset.back ? preset.back() : closePanel();
    if (t.matches('[data-back]')) return back();
    if (t.matches('[data-del]')) { if (await ask(`Xoá nhóm "${g.name}" khỏi danh sách? Nhóm trên Facebook vẫn còn.`)) { await remove('groups', g.id); toast('Đã xoá nhóm'); back(); } return; }
    if (t.matches('[data-gsave]')) {
      g.name = g.name.trim();
      const raw = g.url.trim();
      g.url = safeUrl(raw);
      if (!g.url) return toast(raw ? 'Link chưa đúng. Dán lại link bắt đầu bằng https://' : 'Dán link nhóm');
      if (!g.name) g.name = fbGroupSlug(g.url) || new URL(g.url).hostname;
      await save('groups', g);
      toast('Đã lưu nhóm');
      back();
    }
  };
}

export const groupRow = g => `<li class="tap" data-group="${esc(g.id)}"><div class="main"><b>${esc(g.name)}</b><span class="small muted">${esc(groupKind(g.url))}${g.crop ? ' · ' + esc(cropName(g.crop)) : ' · Mọi loại cây'}</span></div><a class="btn sm" href="${esc(safeUrl(g.url))}" target="_blank" rel="noopener noreferrer">Mở nhóm</a></li>`;
