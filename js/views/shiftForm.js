// Biểu mẫu thêm / sửa ca làm
import * as db from '../db.js';
import { S, TASKS, WEATHER, byId, sorted, itemQty, itemAvg, saveShift, deleteShift, save, setSettings } from '../store.js';
import { syncPicked } from '../sales.js';
import { esc, uid, today, num, numIn, money, toNum, toMoney, sum, fmtDate, sameName } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip, shrinkImage } from '../ui.js';
import { autoForShift } from '../weather.js';
import { thumb, itemPhoto, fillThumbs } from '../photos.js';
import { openAsk, cropOf } from '../ask.js';
import { plotField, bindPlotField } from './plotPick.js';

const NEW = '__new';

// Người làm mới gõ tên ngay trong ca: tạo công nhân (trùng tên thì dùng người đã có), nhớ giá theo công hay theo ký
async function addWorkers(labor) {
  for (const l of labor) {
    if (l.workerId !== NEW) continue;
    const name = String(l.newName || '').trim();
    const kg = l.by === 'kg', rate = toMoney(l.rate);
    let w = S.workers.find(x => sameName(x.name, name));
    if (!w) { w = { id: uid(), name, phone: '', rate: kg ? '' : rate || '', rateKg: kg ? rate || '' : '' }; await save('workers', w); }
    l.workerId = w.id; delete l.newName;
  }
  for (const l of labor) {
    const w = byId('workers', l.workerId);
    if (w && l.by === 'kg' && toMoney(l.rate) && !+w.rateKg) await save('workers', { ...w, rateKg: toMoney(l.rate) });
  }
}

// Dòng nhân công dễ ghi nhầm (dùng thử 23/12, vai bà Ba): có số mà không có giá thì tiền công thành 0 đ;
// trả theo công mà quá 3 công một ngày thì thường là số ký hái gõ nhầm vào ô công
export const laborWarnings = (labor, nameOf) => labor.filter(l => l.workerId).flatMap(l => {
  const n = toNum(l.cong), kg = l.by === 'kg';
  if (n > 0 && !toMoney(l.rate)) return [`${nameOf(l)} chưa có giá ${kg ? 'mỗi ký' : 'một công'}, tiền công sẽ là 0 đ`];
  return !kg && n > 3 ? [`${nameOf(l)} ghi ${num(n)} công trong một ngày. Nếu đó là số ký hái thì đổi "công" thành "ký"`] : [];
});

export function openShift(existing, preset = {}) {
  const isNew = !existing;
  const sh = existing ? structuredClone(existing) : {
    id: uid(), date: preset.date || today(), type: preset.type || '', plotIds: [...(preset.plotIds || (S.plots.length === 1 ? [S.plots[0].id] : []))], harvestId: preset.harvestId || '',
    weather: autoForShift(), materials: (preset.materials || []).map(l => ({ itemId: l.itemId, qty: l.qty })), labor: [], other: 0, otherNote: '', note: preset.note || '', photoIds: [], recipeId: '', tanks: ''
  };
  sh.materials ||= []; sh.labor ||= []; sh.photoIds ||= [];
  sh.labor = sh.labor.map(l => ({ ...l, by: l.by === 'kg' ? 'kg' : 'cong', cong: numIn(l.cong), rate: numIn(l.rate) }));
  sh.materials = sh.materials.map(l => ({ ...l, qty: numIn(l.qty) }));
  sh.other = numIn(sh.other);
  // Ca hái: dòng mới theo dòng trên (hay lần hái trước); người có sẵn giá mỗi ký thì trả theo ký (dùng thử 23/12)
  const newBy = w => sh.type === 'thu' && (+w?.rateKg || (sh.labor.at(-1)?.by || S.settings.harvestPayBy) === 'kg') ? 'kg' : 'cong';
  const rateOf = (w, by) => w ? numIn(+(by === 'kg' ? w.rateKg : w.rate) || '') : '';
  const newPhotos = []; // {id, blob, url}
  const urls = {};
  const removed = new Set();

  const body = sheet(isNew ? (preset.planId ? 'Ghi ca làm theo kế hoạch' : 'Thêm ca làm') : 'Sửa ca làm');

  const lineCost = l => (+toNum(l.qty) || 0) * itemAvg(l.itemId);
  const laborAmt = l => toNum(l.cong) * toMoney(l.rate);
  const total = () => sum(sh.materials, lineCost) + sum(sh.labor, laborAmt) + toMoney(sh.other);

  // Số trong kho chưa tính ca này (khi sửa ca, cộng lại phần ca này đã trừ)
  const before = id => Math.round((itemQty(id) - sum(S.moves.filter(m => m.shiftId === sh.id && m.itemId === id), m => m.qty)) * 1000) / 1000;
  function matLine(l, i) {
    const it = byId('items', l.itemId);
    const left = it ? before(it.id) : null;
    return `<div class="line" data-i="${i}">
      <select data-m="itemId" aria-label="Vật tư"><option value="">Chọn vật tư…</option>${sorted('items').map(x => opt(x.id, x.name, l.itemId)).join('')}</select>
      <input data-m="qty" inputmode="decimal" placeholder="Số lượng" value="${esc(l.qty)}" aria-label="Số lượng">
      <button type="button" class="icon" data-rm-m="${i}" aria-label="Bỏ dòng này">✕</button>
      ${it ? `<span class="u" style="grid-column:1/-1">${thumb(itemPhoto(it.id), 'sm')}${esc(it.unit || '')} · kho còn ${num(left)} ${esc(it.unit || '')} ·&nbsp;<span data-cost="${i}">${money(lineCost(l))}</span></span>` : ''}
      <span class="note warn" data-over="${i}" style="grid-column:1/-1"${overOf(l) ? '' : ' hidden'}>${esc(overOf(l))}</span>
    </div>`;
  }
  function labLine(l, i) {
    const kg = l.by === 'kg';
    const who = l.workerId === NEW
      ? `<input data-l="newName" value="${esc(l.newName || '')}" placeholder="Tên người mới, VD: Chị Hoa" aria-label="Tên người mới">`
      : `<select data-l="workerId" aria-label="Người làm"><option value="">Chọn người…</option>${sorted('workers').map(w => opt(w.id, w.name, l.workerId)).join('')}<option value="${NEW}">+ Người mới…</option></select>`;
    return `<div class="line lab" data-i="${i}">
      ${who}
      <button type="button" class="icon" data-rm-l="${i}" aria-label="Bỏ dòng này">✕</button>
      <input data-l="cong" inputmode="decimal" placeholder="${kg ? 'Số ký' : 'Công'}" value="${esc(l.cong)}" aria-label="${kg ? 'Số ký hái' : 'Số công'}">
      <select data-l="by" aria-label="Trả theo">${opt('cong', 'công', l.by)}${opt('kg', 'ký', l.by)}</select>
      <input data-money data-l="rate" inputmode="numeric" placeholder="${kg ? 'Giá mỗi ký' : 'Giá công'}" value="${esc(l.rate)}" aria-label="${kg ? 'Giá mỗi ký hái' : 'Giá một công'}">
    </div>`;
  }

  // Báo ngay dưới dòng vật tư khi gõ số lượng quá số trong kho (cộng cả các dòng cùng món)
  function overOf(l) {
    if (!l.itemId || !(toNum(l.qty) > 0)) return '';
    const q = sum(sh.materials.filter(x => x.itemId === l.itemId), x => toNum(x.qty) > 0 ? toNum(x.qty) : 0);
    if (q <= before(l.itemId) + 1e-9) return '';
    const u = byId('items', l.itemId)?.unit || '';
    return `Kho chỉ còn ${num(Math.max(0, before(l.itemId)))} ${u}, ca này dùng ${num(q)} ${u}. Nếu đã mua mà chưa ghi, ghi Nhập hàng ở Kho.`.replace(/\s+/g, ' ');
  }
  // Gõ số lượng: tiền của dòng và câu báo quá kho đổi ngay, không chờ rời ô
  const upOver = () => {
    body.querySelectorAll('[data-over]').forEach(el => { const msg = overOf(sh.materials[+el.dataset.over] || {}); el.textContent = msg; el.hidden = !msg; });
    body.querySelectorAll('[data-cost]').forEach(el => { el.textContent = money(lineCost(sh.materials[+el.dataset.cost] || {})); });
  };
  // Ca dùng nhiều hơn số trong kho: nói rõ từng món để hỏi trước khi lưu
  function overStock() {
    const need = {};
    for (const l of sh.materials) if (l.itemId && toNum(l.qty) > 0) need[l.itemId] = (need[l.itemId] || 0) + toNum(l.qty);
    return Object.entries(need).filter(([id, q]) => q > before(id) + 1e-9).map(([id, q]) => {
      const it = byId('items', id), u = it?.unit || '';
      return `Kho còn ${num(Math.max(0, before(id)))} ${u} ${it?.name || ''}, ca này dùng ${num(q)} ${u}`.replace(/\s+/g, ' ');
    });
  }

  function draw() {
    const recipes = sorted('recipes');
    body.innerHTML = `
    <label><span>Ngày</span><input type="date" data-k="date" value="${esc(sh.date)}"></label>
    <fieldset><legend>Việc làm</legend><div class="chips">${TASKS.map(t => chip('data-type', t.id, t.name, sh.type === t.id)).join('')}</div></fieldset>
    <fieldset><legend>Lô</legend>${plotField('data-plot', sh.plotIds, { all: 'Cả vườn' })}
      ${S.plots.length ? '' : '<p class="note">Chưa có lô nào. Thêm lô trong Cài đặt.</p>'}</fieldset>
    <fieldset><legend>Thời tiết</legend><div class="chips">${WEATHER.map(w => chip('data-w', w, w, sh.weather === w)).join('')}</div>
      <input data-k="weather" value="${esc(sh.weather)}" placeholder="Hoặc ghi thời tiết" aria-label="Thời tiết"></fieldset>
    <fieldset><legend>Phân thuốc, vật tư dùng</legend>
      ${recipes.length ? `<div class="g2"><label><span>Theo công thức</span><select data-k="recipeId"><option value="">Không dùng công thức</option>${recipes.map(r => opt(r.id, r.name, sh.recipeId)).join('')}</select></label>
      <label><span id="tanks-l">Số ${esc(byId('recipes', sh.recipeId)?.unit || 'bình')}</span><input data-k="tanks" inputmode="decimal" value="${esc(sh.tanks)}" placeholder="VD: 4"></label></div>` : ''}
      <div class="stack" id="mats">${sh.materials.map(matLine).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-add-m>+ Thêm vật tư</button>${S.items.length ? '' : '<span class="note">Chưa có gì trong kho. Nhập hàng ở mục Kho.</span>'}</div>
    </fieldset>
    <fieldset><legend>Nhân công</legend>
      <div class="stack" id="labs">${sh.labor.map(labLine).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-add-l>+ Thêm người làm</button>${S.workers.length > 1 ? '<button type="button" class="btn sm ghost" data-all-l>Thêm tất cả</button>' : ''}</div>
      <p class="note">Người mới, người hái thuê: chọn "+ Người mới…" trong ô tên. Trả theo ký hái thì đổi "công" thành "ký".</p>
    </fieldset>
    <div class="g2">
      <label><span>Chi phí khác (đ)</span><input data-money data-k="other" inputmode="numeric" value="${esc(sh.other || '')}" placeholder="Xăng, điện tưới…"></label>
      <label><span>Chi cho việc gì</span><input data-k="otherNote" value="${esc(sh.otherNote)}"></label>
    </div>
    <fieldset><legend>Hình ảnh</legend>
      <div class="photos" id="photos"></div>
      <label class="btn sm" style="width:max-content;color:var(--ink)"><input type="file" accept="image/*" multiple hidden id="pick">+ Thêm ảnh</label>
    </fieldset>
    <label><span>Ghi chú</span><textarea data-k="note" placeholder="Sâu bệnh thấy được, tình trạng cây…">${esc(sh.note)}</textarea></label>
    <button type="button" class="btn sm ask-btn" data-askai>Hỏi Google, Claude, Gemini</button>
    <div class="total"><span>Tổng chi ca này</span><span id="tot">${money(total())}</span></div>
    <div class="sh-foot">
      ${isNew ? '' : '<button type="button" class="btn danger" data-del>Xoá ca</button>'}
      <button type="button" class="btn" data-close2>Thôi</button>
      <button type="button" class="btn pri" data-save>Lưu ca làm</button>
    </div>`;
    bindPlotField(body, 'data-plot', () => sh.plotIds, { all: 'Cả vườn' });
    drawPhotos();
    fillThumbs(body);
  }

  async function drawPhotos() {
    const box = body.querySelector('#photos');
    if (!box) return;
    const ids = sh.photoIds.filter(id => !removed.has(id));
    for (const id of ids) if (!urls[id]) { const p = await db.get('photos', id); if (p?.blob) urls[id] = URL.createObjectURL(p.blob); }
    const all = [...ids.map(id => ({ id, url: urls[id] })), ...newPhotos];
    box.innerHTML = all.filter(p => p.url).map(p => `<figure><img src="${p.url}" alt="Ảnh ca làm"><button type="button" data-rm-p="${p.id}" aria-label="Bỏ ảnh">✕</button></figure>`).join('');
  }

  function applyRecipe() {
    const r = byId('recipes', sh.recipeId);
    const n = toNum(sh.tanks);
    if (!r || !n) return;
    sh.materials = (r.lines || []).map(l => ({ itemId: l.itemId, qty: Math.round(toNum(l.qty) * n * 1000) / 1000 }));
    if (r.task) { sh.type = r.task; body.querySelectorAll('[data-type]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.type === sh.type))); }
    // Chỉ vẽ lại phần vật tư: vẽ lại cả form lúc rời ô số bình làm mất lần bấm kế tiếp (Lưu, Thêm người làm)
    const m = body.querySelector('#mats');
    if (m) m.innerHTML = sh.materials.map(matLine).join('');
    fillThumbs(body);
    upTotal();
  }

  const upTotal = () => { const t = body.querySelector('#tot'); if (t) t.textContent = money(total()); };

  body.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.k) {
      sh[el.dataset.k] = el.value;
      if (el.dataset.k === 'weather') body.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === el.value));
    }
    const row = el.closest('[data-i]');
    if (row && el.dataset.m) sh.materials[+row.dataset.i][el.dataset.m] = el.value;
    if (row && el.dataset.l) sh.labor[+row.dataset.i][el.dataset.l] = el.value;
    if (row && el.dataset.m) upOver();
    // Gõ số bình theo công thức: tính vật tư ngay khi gõ, không chờ rời ô
    if (el.dataset.k === 'tanks') applyRecipe();
    upTotal();
  });
  body.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.k === 'recipeId') {
      const l = body.querySelector('#tanks-l');
      if (l) l.textContent = 'Số ' + (byId('recipes', sh.recipeId)?.unit || 'bình');
      applyRecipe();
    }
    // Đổi số lượng không vẽ lại form: tiền và câu báo đã đổi khi gõ, vẽ lại lúc rời ô làm mất lần bấm Lưu đầu tiên
    if (el.dataset.m === 'itemId') draw();
    if (el.dataset.l === 'workerId') {
      const i = +el.closest('[data-i]').dataset.i, l = sh.labor[i];
      l.workerId = el.value;
      const w = byId('workers', el.value);
      if (w && sh.type === 'thu' && +w.rateKg && l.by !== 'kg' && (!l.cong || +l.cong === 1) && !l.rate) { l.by = 'kg'; l.cong = ''; }
      if (w && !l.rate) l.rate = rateOf(w, l.by);
      if (!l.cong && l.by !== 'kg') l.cong = 1;
      draw();
      if (el.value === NEW) body.querySelector(`[data-i="${i}"] [data-l="newName"]`)?.focus();
    }
    if (el.dataset.l === 'by') {
      const l = sh.labor[+el.closest('[data-i]').dataset.i], w = byId('workers', l.workerId);
      // Giá tự gõ (không phải giá sẵn của người làm) thì giữ lại khi người đó chưa có giá kiểu mới, để không lưu nhầm 0 đ
      // Trình duyệt báo input trước change, nên l.by có thể đã là kiểu mới: so với giá sẵn của kiểu cũ
      const typed = l.rate !== '' && String(l.rate) !== String(rateOf(w, el.value === 'kg' ? 'cong' : 'kg'));
      l.by = el.value; l.rate = rateOf(w, l.by) || (typed ? l.rate : '');
      if (l.by === 'kg' && +l.cong === 1) l.cong = '';
      draw();
    }
  });
  body.addEventListener('change', async e => {
    if (e.target.id !== 'pick') return;
    for (const f of e.target.files) {
      const blob = await shrinkImage(f);
      newPhotos.push({ id: uid(), blob, url: URL.createObjectURL(blob) });
    }
    e.target.value = '';
    drawPhotos();
  });
  body.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-askai')) {
      return openAsk({ crop: cropOf(sh.plotIds), plotIds: sh.plotIds, type: sh.type, month: +sh.date.slice(5, 7),
        items: sh.materials.map(l => byId('items', l.itemId)?.name).filter(Boolean),
        photos: [...sh.photoIds.filter(id => !removed.has(id)).map(id => ({ id })), ...newPhotos.map(p => ({ id: p.id, blob: p.blob }))] });
    }
    if (b.dataset.type) { sh.type = b.dataset.type; body.querySelectorAll('[data-type]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.hasAttribute('data-plot')) {
      const id = b.dataset.plot;
      if (!id) sh.plotIds = [];
      else sh.plotIds = sh.plotIds.includes(id) ? sh.plotIds.filter(x => x !== id) : [...sh.plotIds, id];
      body.querySelectorAll('[data-plot]').forEach(x => x.setAttribute('aria-pressed', x.dataset.plot ? sh.plotIds.includes(x.dataset.plot) : !sh.plotIds.length));
    }
    else if (b.dataset.w) { sh.weather = b.dataset.w; body.querySelector('[data-k=weather]').value = sh.weather; body.querySelectorAll('[data-w]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.hasAttribute('data-add-m')) { sh.materials.push({ itemId: S.items.length === 1 ? S.items[0].id : '', qty: '' }); draw(); }
    else if (b.hasAttribute('data-add-l')) { // Vườn chỉ có một người làm, chưa có trong ca: chọn sẵn người đó (dùng thử 22/12)
      const one = S.workers.length === 1 && !sh.labor.some(l => l.workerId === S.workers[0].id) ? S.workers[0] : null, by = newBy(one);
      sh.labor.push({ workerId: one?.id || '', by, cong: by === 'kg' ? '' : 1, rate: one ? rateOf(one, by) : '' }); draw();
    }
    else if (b.hasAttribute('data-all-l')) {
      for (const w of S.workers) if (!sh.labor.some(l => l.workerId === w.id)) { const by = newBy(w); sh.labor.push({ workerId: w.id, by, cong: by === 'kg' ? '' : 1, rate: rateOf(w, by) }); }
      draw();
    }
    else if (b.dataset.rmM !== undefined) { sh.materials.splice(+b.dataset.rmM, 1); draw(); }
    else if (b.dataset.rmL !== undefined) { sh.labor.splice(+b.dataset.rmL, 1); draw(); }
    else if (b.dataset.rmP) {
      const id = b.dataset.rmP;
      const k = newPhotos.findIndex(p => p.id === id);
      if (k >= 0) newPhotos.splice(k, 1); else removed.add(id);
      drawPhotos();
    }
    else if (b.hasAttribute('data-close2')) closeSheet();
    else if (b.hasAttribute('data-del')) {
      if (await ask(`Xoá ca làm này? Vật tư đã trừ sẽ được cộng lại vào kho.${(S.sales || []).some(x => x.shiftId === sh.id) ? ' Số ký hái tự ghi ở Thu hoạch cũng xoá theo.' : ''}`)) { await deleteShift(existing); closeSheet(); toast('Đã xoá ca làm'); }
    }
    else if (b.hasAttribute('data-save')) {
      if (!sh.date) { toast('Chọn ngày cho ca làm'); return; }
      if (!sh.type) { toast('Chọn việc đã làm, VD: Tưới, Bón phân'); return; }
      if (sh.labor.some(l => l.workerId === NEW && !String(l.newName || '').trim())) { toast('Nhập tên người mới'); return; }
      const over = overStock();
      if (over.length && !await ask(`${over.join('. ')}. Nếu đã mua mà chưa ghi, ghi Nhập hàng ở Kho trước. Vẫn lưu?`, 'Vẫn lưu', false)) return;
      const warn = laborWarnings(sh.labor, l => l.workerId === NEW ? String(l.newName || '').trim() : byId('workers', l.workerId)?.name || 'Người làm');
      if (warn.length && !await ask(`${warn.join('. ')}. Vẫn lưu?`, 'Vẫn lưu', false)) return;
      await addWorkers(sh.labor);
      if (sh.type === 'thu' && sh.labor.length) await setSettings({ harvestPayBy: sh.labor.some(l => l.by === 'kg') ? 'kg' : 'cong' });
      sh.other = toMoney(sh.other);
      sh.labor = sh.labor.map(l => ({ ...l, cong: toNum(l.cong), rate: toMoney(l.rate) }));
      sh.materials = sh.materials.map(l => ({ ...l, qty: toNum(l.qty) }));
      for (const p of newPhotos) { await db.put('photos', { id: p.id, blob: p.blob, shiftId: sh.id }); sh.photoIds.push(p.id); }
      for (const id of removed) await db.del('photos', id);
      sh.photoIds = sh.photoIds.filter(id => !removed.has(id));
      await saveShift(sh);
      let picked = await syncPicked(sh);
      const plan = preset.planId && byId('plans', preset.planId);
      if (plan) await save('plans', { ...plan, shiftId: sh.id, done: false });
      closeSheet();
      const neg = sh.materials.filter(l => itemQty(l.itemId) < 0).map(l => byId('items', l.itemId)?.name);
      // Lô đó ngày đó đã có thu hoạch ghi tay: hỏi có ghi thêm số ký hái theo ký của ca này không
      if (picked?.skipped) {
        const m = picked.manual, where = (m.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'Vườn';
        const more = await ask(`${where} ngày ${fmtDate(m.date)} đã có ${num(picked.manualQty)} kg ${m.product} ghi tay ở Thu hoạch${picked.manualCount > 1 ? ` (${picked.manualCount} lần)` : ''}, nên app chưa ghi ${num(picked.qty)} kg hái theo ký của ca này. Nếu lần ghi tay chưa tính số ký này thì bấm Ghi thêm.`, 'Ghi thêm', false);
        picked = more ? await syncPicked(sh, {}, true) : null;
        if (!more && !neg.length) return toast('Đã lưu ca làm. Thu hoạch giữ như lần ghi tay.');
      }
      toast(neg.length ? `Đã lưu. Kho đang âm: ${neg.join(', ')}` : picked ? `Đã lưu ca làm, ghi luôn ${num(picked.qty)} kg ${picked.product} vào Thu hoạch` : 'Đã lưu ca làm');
    }
  });

  draw();
}
