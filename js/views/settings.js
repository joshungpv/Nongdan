// Cài đặt: vườn, lô, vụ, sao lưu, dữ liệu
import * as db from '../db.js';
import { ownInSample } from '../sampleWipe.js';
import { S, DATA, CROPS, byId, sorted, save, remove, setSettings, load, emit, cropName, DEFAULTS, mainCrop, treeWord, markChanged } from '../store.js';
import { esc, uid, today, fmtDate, addDays, addMonths, num, numIn, toNum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt } from '../ui.js';
import { syncState, importFile } from '../backup.js';
import { downloadBackup, copyBackup, fileBackupLine, photoLine, restoredToast, undoBox, askUndo } from '../fileBackup.js';
import { dropUndo } from '../restoreSafe.js';
import { openSync } from './sync.js';
import { downloadExcel } from '../exporter.js';
import { seedGuide } from './guide.js';
import { errorCard, openErrorLog } from './errors.js';
import { clearErrors } from '../errlog.js';
import { accountCard, openAccount, openSignup, logoutAsk } from './account.js';
import { openManage } from './accountManage.js';
import * as cloud from '../cloud.js';
import { layoutFields, layoutHint, readLayout, showPlot } from './postMap.js';
import { postsOf, removePlotPosts } from '../posts.js';
import { clearGeo, clearAllGeo } from '../plotGeo.js';
import { MANY, fold } from './plotPick.js';

export const title = 'Cài đặt';

// Danh sách lô trong Cài đặt: nhiều lô thì hiện 30 lô đầu, gõ tên để tìm
function plotRows(q) {
  const all = sorted('plots').filter(p => !q || fold(p.name).includes(fold(q).trim()));
  const show = all.slice(0, S.plots.length > MANY ? 30 : all.length);
  return `<ul class="list">${show.map(p => `<li class="tap" data-plot="${p.id}"><div class="main"><b>${esc(p.name)}</b><span class="small muted">${esc(cropName(p.crop))}${p.trees ? ` · ${num(p.trees)} ${treeWord(p.crop)}` : ''}${p.area ? ` · ${esc(p.area)}` : ''}${p.year ? ` · trồng ${esc(p.year)}` : ''}</span></div></li>`).join('')}</ul>
    ${all.length > show.length ? `<p class="small muted">Đang hiện ${show.length}/${num(all.length)} lô. Gõ tên lô để tìm.</p>` : ''}${q && !all.length ? '<p class="small muted">Không có lô nào khớp.</p>' : ''}`;
}

export function render(root) {
  const s = S.settings;
  // Đã có tài khoản thì thẻ Google Sheets thu gọn: hai cách đồng bộ cùng lúc dễ rối
  const sheetsBody = `
      <p class="small">Dữ liệu được gửi thẳng vào bảng tính Google Sheets của chính bà con, nằm trên máy chủ của Google. ${cloud.getStatus().server ? 'Phần này không đi qua máy chủ Nongdan, kể cả khi bạn đã đăng nhập tài khoản.' : 'Nongdan không có máy chủ riêng nên không nhận bản nào.'} Ảnh không được gửi lên Google Sheets, chỉ nằm trên máy${cloud.getStatus().server ? ' (tài khoản Nongdan có giữ ảnh)' : ''}.</p>
      <p class="small">Cài một lần khoảng 5 phút, không phải sửa mã: bấm <b>Mở Đồng bộ</b> rồi làm theo 5 bước, dễ nhất là trên máy tính. Google sẽ báo "chưa xác minh ứng dụng" vì mã là của chính bạn, các bước có chỉ cách đi tiếp. Khi đổi máy, mở bảng tính, vào tab <b>Kết nối Nongdan</b> và bấm link ở đó.</p>
      <div class="row"><button class="btn sm pri" data-sync>Mở Đồng bộ</button></div>
      <p class="note">${s.lastBackup ? 'Lần đồng bộ gần nhất: ' + new Date(s.lastBackup).toLocaleString('vi-VN') + (syncState() === 'pending' ? '. Có thay đổi chưa đưa lên.' : '.') : 'Chưa đồng bộ lần nào.'}${s.autoBackup ? ' Đang bật tự đồng bộ.' : ''}</p>
    `;
  root.innerHTML = `
  <div class="head"><h1>Cài đặt</h1></div>
  <div class="grid">
    ${S.plots.length ? accountCard() : ''}
    <article class="card" id="vuon">
      <h2>Vườn</h2>
      <label><span>Tên vườn</span><input id="garden" value="${esc(s.gardenName === DEFAULTS.gardenName ? '' : s.gardenName)}" placeholder="VD: Vườn tiêu Thuận Hạnh"></label>
      <h3 style="margin-top:6px">Lô</h3>
      ${S.plots.length < 2 ? '<p class="small muted" style="margin:0 0 6px">Có nhiều mảnh, nhiều rẫy ở chỗ khác nhau? Thêm mỗi mảnh là một lô, ghi chung trong một sổ. Chi phí, thu hoạch, lời lỗ sẽ tính riêng từng lô.</p>' : ''}
      ${S.plots.length > MANY ? `<input type="search" id="plot-q" placeholder="Tìm lô, VD: Vườn 12" aria-label="Tìm lô" autocomplete="off">` : ''}
      ${S.plots.length ? `<div id="plot-rows">${plotRows('')}</div>` : '<p class="muted">Chưa có lô nào.</p>'}
      <div class="row"><button class="btn sm pri" data-newplot>+ Thêm lô</button></div>
    </article>
    ${S.plots.length ? '' : accountCard()}
    <article class="card">
      <h2>Vụ mùa</h2>
      <p class="small muted">Đặt vụ để xem tổng chi phí cả vụ ở mục Chi phí.</p>
      ${S.seasons.length ? `<ul class="list">${sorted('seasons', 'from').reverse().map(v => `<li class="tap" data-season="${v.id}"><div class="main"><b>${esc(v.name)}</b><span class="small muted">${fmtDate(v.from)} – ${fmtDate(v.to)}</span></div></li>`).join('')}</ul>` : ''}
      <div class="row"><button class="btn sm pri" data-newseason>+ Thêm vụ</button></div>
    </article>
    ${cloud.loggedIn() ? `<article class="card">
      <details class="fold"><summary><h2>Đồng bộ Google Sheets</h2><span class="small muted">Đã có tài khoản thì không cần. Mở nếu vẫn muốn có bản trên Google Sheets.</span></summary>${sheetsBody}</details>
    </article>` : `<article class="card"><h2>Đồng bộ Google Sheets</h2>${sheetsBody}</article>`}
    <article class="card">
      <h2>Sao lưu ra file</h2>
      <p class="small">Lưu toàn bộ dữ liệu (trừ ảnh) thành một file để cất hoặc chuyển sang máy khác.</p>
      <div class="row"><button class="btn sm" data-export>Tải file sao lưu</button><button class="btn sm" data-copy>Chép dữ liệu</button>
      <label class="btn sm" style="color:var(--ink)"><input type="file" accept="application/json,.json" hidden id="importFile">Mở file sao lưu</label></div>
      <p class="small muted">${fileBackupLine()}</p>
      ${photoLine() ? `<p class="small">${photoLine()}</p>` : ''}
      ${undoBox()}
    </article>
    <article class="card">
      <h2>Nhập, xuất Excel</h2>
      <p class="small">Đang ghi sổ trong Excel hay Google Sheets? Đưa các dòng ca làm, nhập hàng, chi phí vào Nongdan, xem trước rồi mới nhập. Cần xem hay gửi sổ bằng Excel thì xuất ra file .xlsx.</p>
      <div class="row"><a class="btn sm" href="#nhap-file">Mở Nhập từ Excel</a><button class="btn sm" data-xlsx>Xuất ra Excel</button></div>
    </article>
    <article class="card">
      <h2>Dữ liệu trên máy</h2>
      <p class="small">${db.persistent ? 'Dữ liệu đang lưu trong trình duyệt của máy này. Nên sao lưu thường xuyên, vì xoá dữ liệu trình duyệt sẽ mất hết.' : '<b class="bad">Trình duyệt này không cho lưu lâu dài. Dữ liệu sẽ mất khi tải lại trang.</b>'}</p>
      <p class="small">Cài lên điện thoại: mở bằng Chrome, bấm menu ⋮ › Thêm vào màn hình chính. Trên iPhone: mở bằng Safari, bấm Chia sẻ › Thêm vào MH chính.</p>
      <p class="small">Dữ liệu đi đâu khi đồng bộ, vào nhóm hay xem thời tiết: xem <a href="#du-lieu">Dữ liệu của bạn</a>.</p>
      <div class="row">
        ${S.settings.sample ? '<button class="btn sm danger" data-wipe>Xoá vườn mẫu</button>' : '<button class="btn sm danger" data-wipe>Xoá toàn bộ dữ liệu</button>'}
      </div>
    </article>
    ${errorCard()}
  </div>`;

  const pq = root.querySelector('#plot-q');
  if (pq) pq.oninput = () => { root.querySelector('#plot-rows').innerHTML = plotRows(pq.value); };
  root.querySelector('#garden').onchange = e => setSettings({ gardenName: e.target.value.trim() || DEFAULTS.gardenName });
  root.querySelector('#importFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { if (await importFile(f, ask)) await restoredToast(); }
    catch (err) { toast(err.message || 'File không đọc được'); }
    e.target.value = '';
  };
  root.onclick = async e => {
    const b = e.target.closest('[data-plot],[data-season],button');
    if (!b) return;
    if (b.dataset.plot) return openPlot(byId('plots', b.dataset.plot));
    if (b.dataset.season) return openSeason(byId('seasons', b.dataset.season));
    if (b.hasAttribute('data-newplot')) return openPlot();
    if (b.hasAttribute('data-newseason')) return openSeason();
    if (b.hasAttribute('data-sync')) return openSync();
    if (b.hasAttribute('data-acc')) return cloud.loggedIn() ? cloud.syncNow() : openAccount();
    if (b.hasAttribute('data-accnew')) return openSignup();
    if (b.hasAttribute('data-accout')) return logoutAsk();
    if (b.hasAttribute('data-accman')) return openManage(b.dataset.accman);
    if (b.hasAttribute('data-errors')) return openErrorLog();
    if (b.hasAttribute('data-xlsx')) {
      // Sổ lớn mất vài giây: báo trước, để màn kịp vẽ lời báo rồi mới làm file
      if (b.disabled) return;
      b.disabled = true; toast('Đang làm file Excel sổ vườn…');
      await new Promise(r => setTimeout(r, 60));
      try { downloadExcel(); toast('Đang tải file Excel sổ vườn'); } finally { b.disabled = false; }
      return;
    }
    if (b.hasAttribute('data-export')) { await downloadBackup(); return; }
    if (b.hasAttribute('data-copy')) { await copyBackup(); return; }
    if (b.hasAttribute('data-undoopen')) { await askUndo(); return; }
    if (b.hasAttribute('data-wipe')) {
      const acc = cloud.loggedIn();
      const own = S.settings.sample ? ownInSample() : null;
      const keepNote = own && own.keep.length ? ` Phần bạn tự ghi${own.text ? ` (${own.text})` : ''} được giữ lại.${own.drop ? ` ${own.drop} mục bạn ghi trên lô, mặt hàng, người làm mẫu sẽ xoá theo.` : ''}` : own && own.drop ? ` ${own.drop} mục bạn ghi trên lô, mặt hàng, người làm mẫu sẽ xoá theo.` : '';
      if (!await ask(S.settings.sample ? `Xoá vườn mẫu để bắt đầu ghi vườn thật?${keepNote}` : acc ? 'Xoá toàn bộ dữ liệu trên máy này? Máy này sẽ đăng xuất. Sổ trên tài khoản vẫn còn, đăng nhập lại là lấy về.' : 'Xoá toàn bộ dữ liệu trên máy này? Không lấy lại được nếu chưa sao lưu.')) return;
      // Đăng xuất trước để việc xoá trên máy không bị gửi lên xoá luôn sổ trên tài khoản
      if (acc) await cloud.logout();
      for (const st of [...DATA, 'photos']) await db.clear(st);
      // Xoá cả phần cài đặt: tên vườn, vị trí, đồng bộ, nhóm, cách ghép cột. Chỉ giữ số bản dữ liệu.
      await db.put('meta', { ...DEFAULTS, schema: S.settings.schema, id: 'settings' });
      await clearAllGeo();
      await dropUndo(); // sổ cũ giữ khi mở file sao lưu cũng xoá
      // Vườn mẫu: ghi lại phần bà con tự thêm
      for (const o of own?.keep || []) await db.put(o.store, o.rec);
      clearErrors();
      await load();
      await seedGuide();
      markChanged(0);
      emit();
      toast(own?.keep.length ? `Đã xoá vườn mẫu, giữ lại ${own.text || 'phần bạn tự ghi'}` : 'Đã xoá');
      location.hash = 'hom-nay';
    }
  };
}

export function openPlot(plot) {
  const isNew = !plot;
  const p = plot ? { ...plot, trees: numIn(plot.trees) } : { id: uid(), name: '', crop: mainCrop() || cropFromName(S.settings.gardenName) || 'ca_phe', trees: '', area: '', year: '' };
  const b = sheet(isNew ? 'Lô mới' : 'Sửa lô', `
    <label><span>Tên lô</span><input id="p-name" value="${esc(p.name)}" placeholder="VD: Lô A, Rẫy dưới suối"></label>
    <div class="g2">
      <label><span>Cây trồng</span><select id="p-crop">${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, p.crop)).join('')}</select></label>
      <label><span id="p-treesl">Số ${treeWord(p.crop)}</span><input id="p-trees" inputmode="numeric" value="${esc(p.trees)}"></label>
      <label><span>Diện tích</span><input id="p-area" value="${esc(p.area)}" placeholder="VD: 1,2 ha"></label>
      <label><span>Năm trồng</span><input id="p-year" inputmode="numeric" value="${esc(p.year)}"></label>
    </div>
    <label class="check"><input type="checkbox" id="p-young"${p.young ? ' checked' : ''}> Lô mới trồng, chưa cho trái: tiền trồng, chăm lô này để riêng, không trừ vào lời lỗ vụ (có thu hoạch thì tự tính lại)</label>
    <fieldset><legend>Sơ đồ <span data-w>${treeWord(p.crop)}</span> (không bắt buộc)</legend>${layoutFields(p)}
      ${isNew ? '' : `<div class="row"><button type="button" class="btn sm" data-map>Mở sơ đồ <span data-w>${treeWord(p.crop)}</span></button></div>`}</fieldset>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  const crop = () => b.querySelector('#p-crop').value;
  b.querySelector('#p-crop').onchange = () => {
    const w = treeWord(crop());
    b.querySelector('#p-treesl').textContent = 'Số ' + w; b.querySelector('[data-wl]').textContent = `Số ${w} mỗi hàng`;
    b.querySelectorAll('[data-w]').forEach(x => { x.textContent = w; });
    layoutHint(b, { crop: crop() });
  };
  // Lô mới: tên có chữ tiêu, cà phê, sầu riêng thì chọn sẵn cây đó, trừ khi đã tự chọn cây
  let picked = !isNew;
  b.querySelector('#p-crop').addEventListener('change', () => { picked = true; });
  b.oninput = e => {
    const g = !picked && e.target.id === 'p-name' && cropFromName(e.target.value);
    if (g && g !== crop()) { b.querySelector('#p-crop').value = g; b.querySelector('#p-crop').onchange(); }
    layoutHint(b, { crop: crop() });
  };
  layoutHint(b, p);
  b.onclick = async e => {
    if (e.target.closest('[data-del]')) {
      if (S.shifts.some(s => (s.plotIds || []).includes(p.id))) return toast('Lô đã có ca làm nên không xoá được');
      const n = postsOf(p.id).length;
      if (await ask(`Xoá ${p.name}?${n ? ` ${num(n)} ${treeWord(p.crop)} đã ghi trên sơ đồ cũng bị xoá.` : ''}`)) { await removePlotPosts(p.id); await remove('plots', p.id); await clearGeo(p.id); closeSheet(); }
      return;
    }
    if (e.target.closest('[data-map]')) { closeSheet(); return showPlot(p.id); }
    if (!e.target.closest('[data-save]')) return;
    p.name = b.querySelector('#p-name').value.trim();
    if (!p.name) return toast('Nhập tên lô');
    p.crop = b.querySelector('#p-crop').value;
    const named = cropFromName(p.name);
    if (named && named !== p.crop && (isNew || plot.name !== p.name || plot.crop !== p.crop) && !await ask(`Tên lô có chữ ${CROPS[named].name.toLocaleLowerCase('vi')} mà cây trồng chọn ${CROPS[p.crop].name.toLocaleLowerCase('vi')}. Vẫn lưu?`, 'Vẫn lưu', false)) return;
    p.trees = Math.round(toNum(b.querySelector('#p-trees').value)) || '';
    p.area = b.querySelector('#p-area').value.trim();
    p.year = b.querySelector('#p-year').value.trim();
    p.young = b.querySelector('#p-young').checked;
    const err = readLayout(b, p);
    if (err) return toast(err);
    await save('plots', p); closeSheet(); toast('Đã lưu lô');
  };
}

// Vụ gợi ý theo cây chính: tiêu từ tháng 5 tới hết tháng 4 năm sau (hái đầu năm),
// cà phê theo niên vụ từ 1/10 tới hết 30/9 năm sau (hái từ tháng 10 kéo sang tháng 1), cây khác 12 tháng từ tháng này. Đã có vụ đó thì gợi ý vụ kế.
const START = { tieu: 5, ca_phe: 10 };
// Lô đầu tiên: đoán cây theo tên vườn ("Vườn tiêu anh Tư" là tiêu)
export function cropFromName(n) {
  const k = fold(n);
  return /\btieu\b/.test(k) ? 'tieu' : /\b(ca phe|cafe|coffee)\b/.test(k) ? 'ca_phe' : /\bsau rieng\b/.test(k) ? 'sau_rieng' : '';
}
export function seasonGuess(crop = mainCrop(), t = today()) {
  const m = START[crop];
  let from = m ? `${+t.slice(5, 7) >= m ? t.slice(0, 4) : +t.slice(0, 4) - 1}-${String(m).padStart(2, '0')}-01` : t.slice(0, 8) + '01';
  while (S.seasons.some(x => x.from === from)) from = addMonths(from, 12);
  const to = addDays(addMonths(from, 12), -1), y1 = from.slice(0, 4), y2 = to.slice(0, 4);
  const name = `Vụ ${crop && crop !== 'khac' ? cropName(crop).toLocaleLowerCase('vi') + ' ' : ''}${y1 === y2 ? y1 : y1 + '–' + y2}`;
  return { name, from, to };
}

export function openSeason(season, preset = null) {
  const isNew = !season;
  const v = season ? { ...season } : { id: uid(), ...(preset || seasonGuess()) };
  const b = sheet(isNew ? 'Vụ mới' : 'Sửa vụ', `
    <label><span>Tên vụ</span><input id="v-name" value="${esc(v.name)}"></label>
    <div class="g2">
      <label><span>Từ ngày</span><input id="v-from" type="date" value="${esc(v.from)}"></label>
      <label><span>Đến ngày</span><input id="v-to" type="date" value="${esc(v.to)}"></label>
    </div>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-del]') && await ask(`Xoá ${v.name}? Ca làm không bị xoá.`)) { await remove('seasons', v.id); closeSheet(); return; }
    if (!e.target.closest('[data-save]')) return;
    v.name = b.querySelector('#v-name').value.trim() || 'Vụ';
    v.from = b.querySelector('#v-from').value; v.to = b.querySelector('#v-to').value;
    if (!v.from || !v.to || v.to < v.from) return toast('Ngày kết thúc phải sau ngày bắt đầu');
    await save('seasons', v); closeSheet(); toast('Đã lưu vụ');
  };
}
