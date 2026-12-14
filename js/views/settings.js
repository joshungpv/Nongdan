// Cài đặt: vườn, lô, vụ, sao lưu, dữ liệu
import * as db from '../db.js';
import { S, DATA, CROPS, byId, sorted, save, remove, setSettings, load, emit, cropName, DEFAULTS } from '../store.js';
import { esc, uid, today, fmtDate, addDays, addMonths, toNum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt } from '../ui.js';
import { snapshot, restore, toSheets, fromSheets } from '../backup.js';
import { seedGuide } from './guide.js';

export const title = 'Cài đặt';

export function render(root) {
  const s = S.settings;
  root.innerHTML = `
  <div class="head"><h1>Cài đặt</h1></div>
  <div class="grid">
    <article class="card">
      <h2>Vườn</h2>
      <label><span>Tên vườn</span><input id="garden" value="${esc(s.gardenName)}"></label>
      <h3 style="margin-top:6px">Lô</h3>
      ${S.plots.length ? `<ul class="list">${sorted('plots').map(p => `<li class="tap" data-plot="${p.id}"><div class="main"><b>${esc(p.name)}</b><span class="small muted">${esc(cropName(p.crop))}${p.trees ? ` · ${p.trees} cây` : ''}${p.area ? ` · ${esc(p.area)}` : ''}${p.year ? ` · trồng ${esc(p.year)}` : ''}</span></div></li>`).join('')}</ul>` : '<p class="muted">Chưa có lô nào.</p>'}
      <div class="row"><button class="btn sm pri" data-newplot>+ Thêm lô</button></div>
    </article>
    <article class="card">
      <h2>Vụ mùa</h2>
      <p class="small muted">Đặt vụ để xem tổng chi phí cả vụ ở mục Chi phí.</p>
      ${S.seasons.length ? `<ul class="list">${sorted('seasons', 'from').reverse().map(v => `<li class="tap" data-season="${v.id}"><div class="main"><b>${esc(v.name)}</b><span class="small muted">${fmtDate(v.from)} – ${fmtDate(v.to)}</span></div></li>`).join('')}</ul>` : ''}
      <div class="row"><button class="btn sm pri" data-newseason>+ Thêm vụ</button></div>
    </article>
    <article class="card">
      <h2>Sao lưu vào Google Sheets</h2>
      <p class="small">Dữ liệu được gửi thẳng vào bảng tính Google Sheets của chính bà con, không qua máy chủ nào khác. Ảnh không được sao lưu, chỉ nằm trên máy.</p>
      <details><summary class="small" style="cursor:pointer;font-weight:600">Cách cài (làm một lần, khoảng 5 phút)</summary>
        <ol class="small">
          <li>Mở Google Sheets, tạo một bảng tính mới, đặt tên "Nongdan sao lưu".</li>
          <li>Vào Tiện ích mở rộng › Apps Script, xoá hết mã có sẵn, dán mã trong tệp <b>apps-script/Code.gs</b> của Nongdan.</li>
          <li>Đổi dòng MA_BI_MAT thành một mã riêng, khó đoán. Bấm Lưu.</li>
          <li>Bấm Triển khai › Tuỳ chọn triển khai mới › Ứng dụng web. Thực thi với tư cách: Tôi. Người có quyền truy cập: Bất kỳ ai. Bấm Triển khai và cho phép.</li>
          <li>Sao chép đường dẫn ứng dụng web (có đuôi /exec), dán vào ô dưới cùng mã bí mật.</li>
        </ol>
      </details>
      <label><span>Đường dẫn ứng dụng web</span><input id="sheetUrl" value="${esc(s.sheetUrl)}" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url"></label>
      <label><span>Mã bí mật</span><input id="sheetKey" type="password" value="${esc(s.sheetKey)}" autocomplete="off"></label>
      <label style="display:flex;align-items:center;gap:10px;color:var(--ink)"><input type="checkbox" id="autoBackup" ${s.autoBackup ? 'checked' : ''} style="width:22px;min-height:22px"> Tự sao lưu mỗi ngày khi có mạng</label>
      <div class="row"><button class="btn sm pri" data-tosheet>Sao lưu ngay</button><button class="btn sm" data-fromsheet>Lấy lại từ Sheets</button></div>
      <p class="note">${s.lastBackup ? 'Lần sao lưu gần nhất: ' + new Date(s.lastBackup).toLocaleString('vi-VN') : 'Chưa sao lưu lần nào.'}</p>
    </article>
    <article class="card">
      <h2>Sao lưu ra file</h2>
      <p class="small">Lưu toàn bộ dữ liệu (trừ ảnh) thành một file để cất hoặc chuyển sang máy khác.</p>
      <div class="row"><button class="btn sm" data-export>Tải file sao lưu</button><button class="btn sm" data-copy>Chép dữ liệu</button>
      <label class="btn sm" style="color:var(--ink)"><input type="file" accept="application/json,.json" hidden id="importFile">Mở file sao lưu</label></div>
    </article>
    <article class="card">
      <h2>Dữ liệu trên máy</h2>
      <p class="small">${db.persistent ? 'Dữ liệu đang lưu trong trình duyệt của máy này. Nên sao lưu thường xuyên, vì xoá dữ liệu trình duyệt sẽ mất hết.' : '<b class="bad">Trình duyệt này không cho lưu lâu dài. Dữ liệu sẽ mất khi tải lại trang.</b>'}</p>
      <p class="small">Cài lên điện thoại: mở bằng Chrome, bấm menu ⋮ › Thêm vào màn hình chính. Trên iPhone: mở bằng Safari, bấm Chia sẻ › Thêm vào MH chính.</p>
      <div class="row">
        ${S.settings.sample ? '<button class="btn sm danger" data-wipe>Xoá vườn mẫu</button>' : '<button class="btn sm danger" data-wipe>Xoá toàn bộ dữ liệu</button>'}
      </div>
    </article>
  </div>`;

  root.querySelector('#garden').onchange = e => setSettings({ gardenName: e.target.value.trim() || DEFAULTS.gardenName });
  root.querySelector('#sheetUrl').onchange = e => setSettings({ sheetUrl: e.target.value.trim() });
  root.querySelector('#sheetKey').onchange = e => setSettings({ sheetKey: e.target.value });
  root.querySelector('#autoBackup').onchange = e => setSettings({ autoBackup: e.target.checked });
  root.querySelector('#importFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (await ask('Thay toàn bộ dữ liệu trên máy bằng dữ liệu trong file này?', 'Thay')) { await restore(o); toast('Đã mở file sao lưu'); }
    } catch (err) { toast(err.message || 'File không đọc được'); }
    e.target.value = '';
  };
  root.onclick = async e => {
    const b = e.target.closest('[data-plot],[data-season],button');
    if (!b) return;
    if (b.dataset.plot) return openPlot(byId('plots', b.dataset.plot));
    if (b.dataset.season) return openSeason(byId('seasons', b.dataset.season));
    if (b.hasAttribute('data-newplot')) return openPlot();
    if (b.hasAttribute('data-newseason')) return openSeason();
    if (b.hasAttribute('data-tosheet')) {
      b.disabled = true;
      try { await toSheets(); toast('Đã sao lưu vào Google Sheets'); } catch (err) { toast('Chưa sao lưu được: ' + (navigator.onLine ? err.message : 'không có mạng')); }
      b.disabled = false; return;
    }
    if (b.hasAttribute('data-fromsheet')) {
      try {
        const o = await fromSheets();
        if (await ask(`Bản trên Sheets lưu lúc ${new Date(o.at).toLocaleString('vi-VN')}. Thay toàn bộ dữ liệu trên máy bằng bản này?`, 'Thay')) { await restore(o); toast('Đã lấy lại dữ liệu'); }
      } catch (err) { toast('Chưa lấy được: ' + err.message); }
      return;
    }
    if (b.hasAttribute('data-export')) {
      const blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `nongdan-${today()}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return toast('Đang tải file. Nếu không thấy, bấm "Chép dữ liệu".');
    }
    if (b.hasAttribute('data-copy')) {
      try { await navigator.clipboard.writeText(JSON.stringify(snapshot())); toast('Đã chép. Dán vào Zalo, ghi chú hoặc email để cất.'); }
      catch (err) { toast('Máy không cho chép'); }
      return;
    }
    if (b.hasAttribute('data-wipe')) {
      if (!await ask(S.settings.sample ? 'Xoá vườn mẫu để bắt đầu ghi vườn thật?' : 'Xoá toàn bộ dữ liệu trên máy này? Không lấy lại được nếu chưa sao lưu.')) return;
      for (const st of [...DATA, 'photos']) await db.clear(st);
      await setSettings({ sample: false, weather: S.settings.weather?.sample ? null : S.settings.weather, guideSeeded: false, lastBackup: 0 });
      await load();
      await seedGuide();
      emit();
      toast('Đã xoá');
      location.hash = 'hom-nay';
    }
  };
}

export function openPlot(plot) {
  const isNew = !plot;
  const p = plot ? { ...plot } : { id: uid(), name: '', crop: 'ca_phe', trees: '', area: '', year: '' };
  const b = sheet(isNew ? 'Lô mới' : 'Sửa lô', `
    <label><span>Tên lô</span><input id="p-name" value="${esc(p.name)}" placeholder="VD: Lô A, Rẫy dưới suối"></label>
    <div class="g2">
      <label><span>Cây trồng</span><select id="p-crop">${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, p.crop)).join('')}</select></label>
      <label><span>Số cây, số trụ</span><input id="p-trees" inputmode="numeric" value="${esc(p.trees)}"></label>
      <label><span>Diện tích</span><input id="p-area" value="${esc(p.area)}" placeholder="VD: 1,2 ha"></label>
      <label><span>Năm trồng</span><input id="p-year" inputmode="numeric" value="${esc(p.year)}"></label>
    </div>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-del]')) {
      if (S.shifts.some(s => (s.plotIds || []).includes(p.id))) return toast('Lô đã có ca làm nên không xoá được');
      if (await ask(`Xoá ${p.name}?`)) { await remove('plots', p.id); closeSheet(); }
      return;
    }
    if (!e.target.closest('[data-save]')) return;
    p.name = b.querySelector('#p-name').value.trim();
    if (!p.name) return toast('Nhập tên lô');
    p.crop = b.querySelector('#p-crop').value;
    p.trees = Math.round(toNum(b.querySelector('#p-trees').value)) || '';
    p.area = b.querySelector('#p-area').value.trim();
    p.year = b.querySelector('#p-year').value.trim();
    await save('plots', p); closeSheet(); toast('Đã lưu lô');
  };
}

export function openSeason(season) {
  const isNew = !season;
  const t = today();
  const v = season ? { ...season } : { id: uid(), name: 'Vụ ' + t.slice(0, 4), from: t.slice(0, 8) + '01', to: addDays(addMonths(t.slice(0, 8) + '01', 12), -1) };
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
