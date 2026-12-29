// Cẩm nang chăm sóc theo giai đoạn, sửa được
import { S, CROPS, save, remove, setSettings, mainCrop } from '../store.js';
import { esc, uid } from '../util.js';
import { sheet, closeSheet, ask, toast, chip, opt } from '../ui.js';
import { GUIDE } from '../guideData.js';
import { openAsk, openNote, notesFor, searchNotes, noteRow, noteClick } from '../ask.js';
import { openGroup, openGroupPost, groupsFor, groupRow } from '../groups.js';
import { openPaste } from '../recipeShare.js';
import { openPhotoAsk } from '../askPhoto.js';

export const title = 'Cẩm nang';
let crop = ''; // mở đúng cây chính của vườn
let find = '';
const month = () => +new Date().getMonth() + 1;

// Giai đoạn mẫu có mã cố định để hai máy cùng tài khoản không sinh ra hai bản giống nhau
const guideId = g => 'g-' + (g.key || `${g.crop}-${g.order}`);
export async function seedGuide(force = false) {
  if (force) for (const g of [...S.guide]) await remove('guide', g.id);
  for (const g of GUIDE) await save('guide', { ...g, id: guideId(g) });
  await setSettings({ guideSeeded: true, guideKeys: GUIDE.filter(g => g.key).map(g => g.key) });
}
// Giai đoạn mẫu mới thêm sau này: thêm cho vườn đã có cẩm nang, mỗi giai đoạn một lần (xoá rồi thì không thêm lại)
export async function addNewGuide() {
  const had = new Set([...(S.settings.guideKeys || []), ...S.guide.map(g => g.key).filter(Boolean)]);
  const add = GUIDE.filter(g => g.key && !had.has(g.key));
  if (!add.length) return;
  for (const g of add) await save('guide', { ...g, id: guideId(g) });
  await setSettings({ guideKeys: [...had, ...add.map(g => g.key)] });
}

export function render(root) {
  const crops = Object.keys(CROPS);
  if (!crop) crop = mainCrop() || 'sau_rieng';
  const list = S.guide.filter(g => g.crop === crop).sort((a, b) => a.order - b.order);
  root.innerHTML = `
  <div class="head"><h1>Cẩm nang chăm sóc</h1><button class="btn" data-askc>Hỏi Google, AI</button><button class="btn pri" data-new>+ Giai đoạn</button></div>
  <div class="row" style="margin-bottom:12px"><button class="btn sm" data-photoask>Chụp ảnh hỏi sâu bệnh</button></div>
  <div class="chips" style="margin-bottom:12px">${crops.map(k => chip('data-crop', k, CROPS[k].name, k === crop)).join('')}</div>
  <p class="note" style="margin-bottom:12px">Nội dung mẫu để bà con tham khảo. Mỗi vườn một khác: bấm "Sửa" để ghi theo kinh nghiệm vườn mình. Liều lượng phân thuốc làm theo nhãn sản phẩm và cán bộ khuyến nông.</p>
  <div class="stack">${list.length ? list.map((g, i) => `
    <details class="stage"${i === 0 ? ' open' : ''}>
      <summary><span class="n">${i + 1}</span><span class="main"><b>${esc(g.title)}</b>${g.when ? `<br><span class="small muted">${esc(g.when)}</span>` : ''}</span></summary>
      <div class="body">${esc(g.body)}</div>
      <div class="row" style="padding-bottom:14px"><button class="btn sm" data-edit="${g.id}">Sửa</button><button class="btn sm" data-askg="${g.id}">Hỏi Google, AI</button>${i > 0 ? `<button class="btn sm ghost" data-up="${g.id}">Lên trên</button>` : ''}</div>
    </details>`).join('') : '<p class="empty">Chưa có giai đoạn nào cho cây này. Bấm "+ Giai đoạn" để ghi.</p>'}</div>
  <section class="card notebook" style="margin-top:16px">
    <div class="row between"><h2 style="margin:0">Sổ tay của vườn</h2><span class="row"><button class="btn sm" data-pastenote>Dán ghi chú</button><button class="btn sm pri" data-addnote>+ Ghi chú</button></span></div>
    <p class="note">Những điều bà con đọc được, hỏi được hay rút ra từ kinh nghiệm, lưu lại để mùa sau mở ra là có, không cần mạng. Mở một ghi chú để gửi cho nhà khác.</p>
    <input type="search" id="n-find" value="${esc(find)}" placeholder="Tìm trong sổ tay, VD: rệp sáp" aria-label="Tìm trong sổ tay">
    <ul class="list notes" id="n-list"></ul>
  </section>
  <section class="card" style="margin-top:16px">
    <div class="row between"><h2 style="margin:0">Nhóm hỏi đáp của tôi</h2><button class="btn sm pri" data-addgroup>+ Thêm nhóm</button></div>
    <p class="note">Lưu link các nhóm Facebook, Zalo hay vào. Khi hỏi, app soạn sẵn bài (đã bỏ tên lô, tên người, số tiền), bạn chọn nhóm và tự đăng.</p>
    ${groupsFor(crop).length ? `<ul class="list">${groupsFor(crop).map(groupRow).join('')}</ul>` : ''}
    <div class="row"><button class="btn sm" data-askgroup>Hỏi trong nhóm</button></div>
  </section>
  <div class="row" style="margin-top:16px"><button class="btn sm ghost" data-reset>Khôi phục nội dung mẫu</button></div>`;
  const drawNotes = () => {
    const all = notesFor(crop), hit = searchNotes(all, find);
    root.querySelector('#n-list').innerHTML = hit.map(noteRow).join('') || `<li class="muted">${all.length ? 'Không thấy ghi chú nào khớp.' : `Chưa có ghi chú cho ${CROPS[crop].name.toLowerCase()}. Bấm "Hỏi Google, AI" ở một giai đoạn, đọc xong bấm "Lưu vào sổ".`}</li>`;
  };
  drawNotes();
  root.querySelector('#n-find').oninput = e => { find = e.target.value; drawNotes(); };
  root.onclick = async e => {
    if (noteClick(e)) return;
    if (e.target.closest('a')) return;
    const gli = e.target.closest('[data-group]');
    if (gli) return openGroup(S.groups.find(g => g.id === gli.dataset.group));
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.crop) { crop = b.dataset.crop; return render(root); }
    if (b.hasAttribute('data-photoask')) return openPhotoAsk({ crop });
    if (b.hasAttribute('data-askc')) return openAsk({ crop, month: month() });
    if (b.dataset.askg) { const g = S.guide.find(x => x.id === b.dataset.askg); return openAsk({ crop: g.crop, stage: g.title, when: g.when, month: month() }); }
    if (b.hasAttribute('data-addnote')) return openNote(null, { crop });
    if (b.hasAttribute('data-addgroup')) return openGroup(null, { crop });
    if (b.hasAttribute('data-askgroup')) return openGroupPost({ crop, month: month() });
    if (b.hasAttribute('data-pastenote')) return openPaste('note');
    if (b.hasAttribute('data-new')) return openStage({ id: uid(), crop, order: (list.at(-1)?.order || 0) + 1, title: '', when: '', body: '' }, true);
    if (b.dataset.edit) return openStage(S.guide.find(g => g.id === b.dataset.edit));
    if (b.dataset.up) {
      const i = list.findIndex(g => g.id === b.dataset.up);
      const a = list[i - 1], c = list[i];
      const o = a.order; await save('guide', { ...a, order: c.order }); await save('guide', { ...c, order: o });
      return;
    }
    if (b.hasAttribute('data-reset') && await ask('Xoá hết cẩm nang hiện tại và đưa nội dung mẫu về như lúc đầu?', 'Khôi phục')) { await seedGuide(true); toast('Đã khôi phục nội dung mẫu'); }
  };
}

function openStage(g, isNew = false) {
  const b = sheet(isNew ? 'Giai đoạn mới' : 'Sửa giai đoạn', `
    <label><span>Cây</span><select id="g-crop">${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, g.crop)).join('')}</select></label>
    <label><span>Tên giai đoạn</span><input id="g-title" value="${esc(g.title)}"></label>
    <label><span>Thời điểm</span><input id="g-when" value="${esc(g.when)}" placeholder="VD: 0–30 ngày sau thu hoạch"></label>
    <label><span>Việc cần làm</span><textarea id="g-body" rows="10">${esc(g.body)}</textarea></label>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-del]') && await ask(`Xoá giai đoạn "${g.title}"?`)) { await remove('guide', g.id); closeSheet(); return; }
    if (!e.target.closest('[data-save]')) return;
    const t = b.querySelector('#g-title').value.trim();
    if (!t) return toast('Nhập tên giai đoạn');
    await save('guide', { ...g, crop: b.querySelector('#g-crop').value, title: t, when: b.querySelector('#g-when').value.trim(), body: b.querySelector('#g-body').value });
    closeSheet(); toast('Đã lưu');
  };
}
