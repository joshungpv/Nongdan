// Hỏi sâu bệnh qua ảnh: bà con chụp lá, gốc, rễ, trái; app soạn câu hỏi kèm lô, tuổi cây, thời tiết gần đây,
// lần phun và bón gần nhất, rồi chuyển ảnh và câu hỏi sang Claude hay Gemini bằng bảng chia sẻ của máy.
// Máy không chia sẻ được ảnh thì chép câu hỏi để dán, ảnh thêm tay. Không khoá API, không máy chủ.
// Ảnh được lưu vào nhật ký của lô (một ca "Việc khác" kèm ghi chú). Câu trả lời chỉ là gợi ý, không phải chẩn đoán.
import * as db from './db.js';
import { S, byId, sorted, saveShift, cropName, treeWord, mainCrop } from './store.js';
import { esc, uid, today, addDays, num } from './util.js';
import { toast, opt, shrinkImage } from './ui.js';
import { panel, closePanel, copyText, openNote, AI } from './ask.js';
import { days, autoForShift } from './weather.js';

export const PARTS = [['la', 'Lá'], ['goc', 'Thân, gốc'], ['re', 'Rễ'], ['trai', 'Trái']];
export const SINCE = ['Vài ngày nay', 'Một, hai tuần', 'Hơn hai tuần'];
export const SPREAD = ['Vài cây', 'Một phần lô', 'Gần cả lô'];
export const NOTICE = 'Câu trả lời chỉ là gợi ý từ ảnh, chưa phải chẩn đoán. Hỏi cán bộ khuyến nông hoặc đại lý trước khi phun thuốc.';
const MAX = 4;

const dmy = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
const lower = s => String(s || '').trim().toLowerCase();
const itemName = id => byId('items', id)?.name || '';
const unitOf = id => byId('items', id)?.unit || '';
const ago = d => { const n = Math.round((new Date(today()) - new Date(d)) / 864e5); return n <= 0 ? 'hôm nay' : `${n} ngày trước`; };

// Ca gần nhất (trong 120 ngày) theo loại việc, của lô này hoặc ca cả vườn
function lastShift(type, plotId) {
  const from = addDays(today(), -120);
  return S.shifts.filter(s => s.type === type && s.date >= from && s.date <= today() && (!plotId || !s.plotIds?.length || s.plotIds.includes(plotId)))
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}
function shiftLine(s) {
  const mats = (s.materials || []).filter(l => itemName(l.itemId)).map(l => `${itemName(l.itemId)} ${String(l.qty).replace('.', ',')} ${unitOf(l.itemId)}`.trim()).join(', ');
  return `${dmy(s.date)} (${ago(s.date)})${mats ? ': ' + mats : ''}`;
}

// Thời tiết 7 ngày qua từ số liệu đã lưu
export function weatherLine() {
  const t = today(), from = addDays(t, -7);
  const ds = days().filter(d => d.date >= from && d.date < t);
  if (!ds.length) return '';
  const rain = ds.reduce((a, d) => a + (d.rain || 0), 0), wet = ds.filter(d => d.rain >= 1).length;
  const hi = Math.round(Math.max(...ds.map(d => d.tmax))), lo = Math.round(Math.min(...ds.map(d => d.tmin)));
  return `${ds.length} ngày qua mưa ${wet} ngày, tổng ${num(rain)} mm, nhiệt độ ${lo}–${hi}°C`;
}

function plotFacts(p, crop) {
  if (!p) return [];
  const age = +p.year > 1950 ? new Date().getFullYear() - +p.year : 0;
  return [`${p.name}: ${lower(cropName(p.crop || crop))}`, p.trees ? `${p.trees} ${treeWord(p.crop)}` : '', +p.year > 1950 ? `trồng năm ${p.year}${age > 0 ? ` (khoảng ${age} năm tuổi)` : ''}` : '', p.area || ''].filter(Boolean).join(', ');
}

// st: { plotId, crop, parts: [k], seen, since, spread, n }
export function buildPhotoPrompt(st) {
  const p = byId('plots', st.plotId);
  const crop = p?.crop || st.crop || '';
  const cw = crop && crop !== 'khac' ? lower(cropName(crop)) : 'cây';
  const parts = PARTS.filter(([k]) => st.parts.includes(k)).map(([, v]) => lower(v));
  const spray = lastShift('phun', st.plotId), fert = lastShift('bon', st.plotId), w = weatherLine();
  const facts = [
    p ? `Lô: ${plotFacts(p, crop)}` : '',
    st.since ? `Thấy từ: ${lower(st.since)}` : '',
    st.spread ? `Số cây bị: ${lower(st.spread)}` : '',
    w ? `Thời tiết: ${w}` : '',
    `Lần phun thuốc gần nhất: ${spray ? shiftLine(spray) : 'chưa ghi lần nào trong 4 tháng qua'}`,
    fert ? `Lần bón phân gần nhất: ${shiftLine(fert)}` : ''
  ].filter(Boolean);
  const how = [
    'Đây chỉ là gợi ý từ ảnh, chưa phải chẩn đoán. Nêu 2 hoặc 3 nguyên nhân có thể nhất, xếp theo khả năng, kể cả nguyên nhân không phải sâu bệnh (thiếu nước, úng, thiếu phân, cháy thuốc).',
    'Với mỗi nguyên nhân: dấu hiệu nào tôi tự kiểm tra thêm ở vườn để phân biệt.',
    crop === 'tieu' ? 'Với tiêu: lá vàng, héo có thể do bệnh ở rễ và gốc (chết nhanh, chết chậm, tuyến trùng). Chỉ tôi cách kiểm tra gốc và rễ trước khi kết luận.' : '',
    'Việc nên làm ngay mà chưa cần thuốc (vệ sinh vườn, thoát nước, tách riêng cây bệnh).',
    'Nếu cần thuốc: chỉ nói nhóm hoạt chất, nhắc tôi hỏi cán bộ khuyến nông hoặc đại lý trước khi phun, đọc liều và thời gian cách ly trên nhãn.',
    'Ảnh chưa đủ rõ thì nói tôi cần chụp thêm chỗ nào.',
    'Trả lời ngắn, dễ hiểu, dùng từ ngữ quen thuộc của nhà nông.'
  ].filter(Boolean);
  return [
    `Tôi là nông dân trồng ${cw}. ${st.n ? `Tôi gửi kèm ${st.n} ảnh chụp ${parts.length ? parts.join(', ') : 'cây'}` : `Tôi sẽ gửi kèm ảnh chụp ${parts.length ? parts.join(', ') : 'cây'}`}. Nhờ bạn xem giúp cây có thể bị gì.`,
    '',
    'Điều tôi thấy: ' + (String(st.seen || '').trim() || 'cây có dấu hiệu lạ, chưa rõ nguyên nhân'),
    '',
    `Thông tin vườn (hôm nay ${dmy(today())}):`,
    ...facts.map(f => '- ' + f),
    '',
    'Cách trả lời:',
    ...how.map(h => '- ' + h)
  ].join('\n');
}

// Ghi chú cho ca trong nhật ký
export const diaryNote = st => ['Chụp ảnh hỏi sâu bệnh', PARTS.filter(([k]) => st.parts.includes(k)).map(([, v]) => lower(v)).join(', '), String(st.seen || '').trim()].filter(Boolean).join(': ').slice(0, 300);

// ctx: { plotIds, crop, photos: [{blob}] } (photos để mở sẵn ảnh đã có)
export function openPhotoAsk(ctx = {}) {
  const b = panel('Hỏi sâu bệnh qua ảnh');
  const plots = sorted('plots');
  const st = {
    plotId: (ctx.plotIds || []).find(id => byId('plots', id)) || (plots.length === 1 ? plots[0].id : ''),
    crop: ctx.crop || mainCrop(), parts: ['la'], seen: '', since: '', spread: '', n: 0
  };
  const pics = [];
  let prompt = '', edited = false, shiftId = '', savedIds = [];
  const addBlob = blob => { const id = uid(); pics.push({ id, blob, url: URL.createObjectURL(blob), file: typeof File === 'function' ? new File([blob], `anh-sau-benh-${pics.length + 1}.jpg`, { type: blob.type || 'image/jpeg' }) : null }); };
  for (const p of (ctx.photos || []).slice(0, MAX)) if (p.blob) addBlob(p.blob);
  const remake = () => { st.n = pics.length; if (!edited) prompt = buildPhotoPrompt(st); };
  remake();

  function draw() {
    b.innerHTML = `
    <p class="banner">${esc(NOTICE)}</p>
    ${plots.length ? `<label><span>Lô</span><select data-st="plotId"><option value="">Cả vườn</option>${plots.map(p => opt(p.id, p.name, st.plotId)).join('')}</select></label>` : ''}
    <fieldset class="ai"><legend>Ảnh chụp chỗ nào</legend><div class="chips">${PARTS.map(([k, v]) => `<label class="check"><input type="checkbox" data-part="${k}"${st.parts.includes(k) ? ' checked' : ''}> ${v}</label>`).join('')}</div>
      <p class="small muted">Chụp gần, đủ sáng, mỗi chỗ một ảnh. Với tiêu, nên chụp cả gốc và rễ.</p>
      <div class="photo-pick"><div class="photos" data-pics>${pics.map(p => `<figure><img alt="Ảnh sâu bệnh" src="${p.url}"><button type="button" data-rmpic="${p.id}" aria-label="Bỏ ảnh">✕</button></figure>`).join('')}</div>
      ${pics.length < MAX ? `<div class="row"><label class="btn sm" style="width:max-content;color:var(--ink)"><input type="file" accept="image/*" capture="environment" hidden data-picin>+ Chụp ảnh</label><label class="btn sm ghost" style="width:max-content;color:var(--ink)"><input type="file" accept="image/*" multiple hidden data-picin>Chọn từ máy</label></div>` : ''}</div>
    </fieldset>
    <label><span>Bạn thấy gì</span><textarea data-st="seen" rows="3" placeholder="VD: lá vàng từ dưới lên, rụng nhiều sau mưa">${esc(st.seen)}</textarea></label>
    <div class="g2"><label><span>Thấy từ khi nào</span><select data-st="since"><option value="">Không rõ</option>${SINCE.map(s => opt(s, s, st.since)).join('')}</select></label>
      <label><span>Bao nhiêu cây bị</span><select data-st="spread"><option value="">Không rõ</option>${SPREAD.map(s => opt(s, s, st.spread)).join('')}</select></label></div>
    <details id="ap-pd"><summary>Xem và sửa câu hỏi</summary><textarea id="ap-p" rows="12">${esc(prompt)}</textarea>
      <button type="button" class="btn sm ghost" data-reprompt>Soạn lại theo lựa chọn</button></details>
    <button type="button" class="btn pri" data-sendpic>Gửi ảnh và câu hỏi cho Claude, Gemini</button>
    <p class="small muted">Bấm Gửi rồi chọn Claude hoặc Gemini trong bảng chia sẻ. Máy không gửi được ảnh thì bấm một nút dưới đây, dán câu hỏi, rồi bấm dấu + trong Claude hoặc Gemini để thêm ảnh.</p>
    <div class="row">${Object.entries(AI).map(([k, v]) => `<a class="btn" data-aip="${k}" target="_blank" rel="noopener noreferrer" href="${esc(v.url)}">Chép câu hỏi, mở ${v.name}</a>`).join('')}</div>
    ${pics.length ? '<button type="button" class="btn sm ghost" data-savepics>Lưu ảnh vào thư viện ảnh của máy</button>' : ''}
    <p class="small muted">Ảnh được lưu vào nhật ký${st.plotId ? ' của ' + esc(byId('plots', st.plotId)?.name || 'lô') : ''} khi bạn gửi hoặc bấm Lưu. App không tự gửi gì đi.</p>
    <div class="sh-foot"><button type="button" class="btn" data-pclose2>Đóng</button><button type="button" class="btn" data-diary>Lưu vào nhật ký</button><button type="button" class="btn" data-note>Ghi câu trả lời</button></div>`;
  }
  draw();

  // Ghi một ca "Việc khác" kèm ảnh vào nhật ký; bấm lại thì cập nhật đúng ca đó
  async function saveDiary() {
    if (!pics.length && !String(st.seen).trim()) return false;
    for (const p of pics) if (!savedIds.includes(p.id)) await db.put('photos', { id: p.id, blob: p.blob, shiftId: shiftId || (shiftId = uid()) });
    for (const id of savedIds.filter(id => !pics.some(p => p.id === id))) await db.del('photos', id);
    savedIds = pics.map(p => p.id);
    const old = byId('shifts', shiftId);
    await saveShift({ ...(old || { id: shiftId, date: today(), type: 'khac', weather: autoForShift(), materials: [], labor: [], other: 0, otherNote: '', recipeId: '', tanks: '' }),
      plotIds: st.plotId ? [st.plotId] : [], note: diaryNote(st), photoIds: [...savedIds] });
    return true;
  }
  // hint: lời dặn vừa hiện (VD thêm ảnh bằng dấu +), giữ lại và nói thêm là đã lưu, để không bị thông báo lưu che mất
  const saved = async hint => {
    try {
      if (await saveDiary()) toast(hint ? hint + ' Ảnh đã lưu vào nhật ký.' : 'Đã lưu ảnh vào nhật ký' + (st.plotId ? ' ' + (byId('plots', st.plotId)?.name || '') : ''));
    } catch { toast((hint ? hint + ' ' : '') + 'Chưa lưu được ảnh vào nhật ký.'); }
  };

  b.oninput = e => {
    const k = e.target.dataset.st;
    if (k) { st[k] = e.target.value; remake(); if (!edited) b.querySelector('#ap-p').value = prompt; }
    if (e.target.id === 'ap-p') { prompt = e.target.value; edited = true; }
  };
  b.onchange = async e => {
    const t = e.target;
    if (t.dataset.st === 'plotId') { st.plotId = t.value; remake(); return draw(); }
    if (t.dataset.part) { st.parts = t.checked ? [...st.parts, t.dataset.part] : st.parts.filter(x => x !== t.dataset.part); remake(); b.querySelector('#ap-p').value = prompt; return; }
    if (t.matches('[data-picin]')) {
      for (const f of t.files) { if (pics.length >= MAX) break; addBlob(await shrinkImage(f)); }
      t.value = ''; remake(); draw();
    }
  };
  b.onclick = e => {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.rmpic) { const k = pics.findIndex(p => p.id === t.dataset.rmpic); if (k >= 0) { URL.revokeObjectURL(pics[k].url); pics.splice(k, 1); } remake(); return draw(); }
    if (t.matches('[data-reprompt]')) { edited = false; remake(); b.querySelector('#ap-p').value = prompt; return; }
    if (t.matches('[data-sendpic]')) return send();
    if (t.dataset.aip) {
      if (!copyText(prompt, b)) { e.preventDefault(); b.querySelector('#ap-pd').open = true; toast('Máy chưa cho chép tự động. Giữ ngón tay trên câu hỏi để chép, rồi bấm lại.'); return; }
      const hint = `Đã chép câu hỏi. Trong ${AI[t.dataset.aip].name}: dán, bấm dấu + để thêm ảnh rồi gửi.`;
      toast(hint); saved(hint);
      return;
    }
    if (t.matches('[data-savepics]')) return savePics();
    if (t.matches('[data-diary]')) { if (!pics.length && !String(st.seen).trim()) return toast('Chụp ảnh hoặc ghi điều bạn thấy trước'); return saved(); }
    if (t.matches('[data-note]')) return openNote(null, { crop: byId('plots', st.plotId)?.crop || st.crop, plotIds: st.plotId ? [st.plotId] : [], q: 'Sâu bệnh: ' + (String(st.seen).trim() || diaryNote(st)) });
    if (t.matches('[data-pclose2]')) return closePanel();
  };

  // Mở bảng chia sẻ ngay trong lúc bấm (máy chỉ cho mở khi người dùng vừa bấm), lưu nhật ký sau
  function send() {
    if (!pics.length) return toast('Chụp hoặc chọn ít nhất một ảnh');
    copyText(prompt, b);
    const nav = globalThis.navigator, files = pics.map(p => p.file).filter(Boolean);
    if (!nav?.share) { const hint = 'Máy này không có bảng chia sẻ. Đã chép câu hỏi: mở Claude hoặc Gemini, dán, rồi bấm dấu + để thêm ảnh.'; toast(hint); saved(hint); return; }
    let data = { text: prompt }, hint = '';
    if (files.length && nav.canShare?.({ files })) data = { text: prompt, files };
    else { hint = 'Máy này chỉ gửi được chữ. Ảnh thì thêm tay bằng dấu + trong Claude hoặc Gemini.'; toast(hint); }
    nav.share(data).catch(err => { if (err?.name !== 'AbortError') toast('Không mở được bảng chia sẻ. Đã chép câu hỏi để dán.'); });
    saved(hint);
  }
  function savePics() {
    const nav = globalThis.navigator, files = pics.map(p => p.file).filter(Boolean);
    if (nav?.share && files.length && nav.canShare?.({ files })) { nav.share({ files }).catch(() => {}); toast('Chọn "Lưu hình ảnh" trong bảng chia sẻ'); return; }
    pics.forEach((p, i) => { const a = document.createElement('a'); a.href = p.url; a.download = `anh-sau-benh-${i + 1}.jpg`; b.append(a); a.click(); a.remove(); });
  }
}
