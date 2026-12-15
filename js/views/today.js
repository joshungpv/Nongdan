// Màn hình Hôm nay
import { S, TASKS, costs, upcoming, plansDue, lowItems, itemQty, owedTotal, dealerOwedTotal, wateringInfo, activeFlowers, fruitAge, harvestDate, byId, taskName, shiftTotal, doneReminder } from '../store.js';
import { esc, today, fmtDayLong, fmtDM, fmtDay, money, monthLabel, monthEnd, num, diffDays } from '../util.js';
import { taskIcon } from '../icons.js';
import { catBars, toast, ask } from '../ui.js';
import { openShift } from './shiftForm.js';
import { openHarvest } from './harvestForms.js';
import { nowText, rainPast, rainNext } from '../weather.js';
import { loadSample } from '../sample.js';
import { openSync } from './sync.js';
import { showDealers } from './stock.js';
import { syncState, importFile } from '../backup.js';
import { planRow, planClick } from './plan.js';

export const title = 'Hôm nay';

function welcome(root) {
  root.innerHTML = `<div class="welcome">
    <img class="logo" src="icons/logo.svg" alt="Nongdan">
    <h1>Nhật ký canh tác số cho nhà vườn</h1>
    <p class="muted">Theo dõi từng ca làm, kho phân thuốc và chi phí, dữ liệu lưu an toàn ngay trên thiết bị.</p>
    <div class="row" style="justify-content:center">
      <a class="btn pri" href="#cai-dat">Bắt đầu: thêm vườn, lô</a>
      <button class="btn" data-sample>Xem thử với vườn mẫu</button>
    </div>
    <p class="note">Vườn mẫu có sẵn vài lô, kho và ca làm để bấm thử. Xoá được trong Cài đặt.</p>
    <div class="restore-box">
      <p><b>Đã dùng Nongdan ở máy khác?</b><br><span class="small muted">Lấy lại dữ liệu từ Google Sheets, hoặc mở file sao lưu đã tải về từ máy cũ.</span></p>
      <div class="row" style="justify-content:center">
        <button class="btn" data-restore>Lấy dữ liệu từ Google Sheets</button>
        <label class="btn"><input type="file" accept="application/json,.json" hidden id="welcomeFile">Mở file sao lưu</label>
      </div>
    </div>
    <div class="restore-box">
      <p><b>Đang ghi sổ bằng Excel?</b><br><span class="small muted">Đưa sổ cũ từ Excel, CSV hay Google Sheets vào, không phải gõ lại.</span></p>
      <div class="row" style="justify-content:center"><a class="btn" href="#nhap-file">Nhập từ Excel</a></div>
    </div>
  </div>`;
  root.querySelector('#welcomeFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { if (await importFile(f, ask)) toast('Đã mở file sao lưu'); }
    catch (err) { toast(err.message || 'File không đọc được'); }
    e.target.value = '';
  };
  root.onclick = async e => {
    if (e.target.closest('[data-restore]')) return openSync('restore');
    const b = e.target.closest('[data-sample]');
    if (b) {
      if (b.disabled) return;
      b.disabled = true; b.textContent = 'Đang tạo vườn mẫu…';
      try { await loadSample(); toast('Đã tạo vườn mẫu'); }
      catch (err) { console.error(err); b.disabled = false; b.textContent = 'Xem thử với vườn mẫu'; toast('Chưa tạo được vườn mẫu. Hãy tải lại trang rồi thử lại.'); }
    }
  };
}

// Nhắc đồng bộ khi dữ liệu chỉ nằm trên máy này
function syncNote() {
  const st = syncState();
  const old = Date.now() - (S.settings.lastBackup || 0) > 3 * 864e5;
  if (st === 'ok' || (st === 'pending' && !old)) return '';
  const msg = st === 'off' ? 'Dữ liệu đang chỉ nằm trên máy này. Đồng bộ lên Google Sheets để đổi máy hay trình duyệt không bị mất.' : 'Đã hơn 3 ngày có thay đổi chưa đồng bộ lên Google Sheets.';
  return `<p class="banner sync-note"><span>${msg}</span><button class="btn sm" data-sync>Đồng bộ</button></p><br>`;
}

export function render(root) {
  if (!S.plots.length && !S.shifts.length && !S.items.length) return welcome(root);
  const t = today();
  const c = costs(t.slice(0, 8) + '01', monthEnd(t));
  const todays = S.shifts.filter(s => s.date === t);
  const rem = upcoming(7);
  const plans = plansDue(7);
  const low = lowItems();
  const owe = owedTotal();
  const dOwe = dealerOwedTotal();
  const wi = wateringInfo();
  const flo = activeFlowers();
  const w = S.settings.weather;
  const wl = w ? `${nowText()}${w.sample ? ' (số liệu mẫu)' : ''} · mưa 3 ngày qua ${num(rainPast(3))} mm` : 'Chưa có thời tiết. Chọn vị trí vườn ở mục Thời tiết.';
  const rainSoon = rainNext(2);

  root.innerHTML = `
  <section class="hero"><div class="hero-in">
    <p class="hero-date">${fmtDayLong(t)}</p>
    <h1>${esc(S.settings.gardenName)}</h1>
    <p class="hero-w">${esc(wl)}</p>
    <div class="quick">${TASKS.slice(0, 6).map(k => `<button class="q" data-q="${k.id}">${taskIcon(k.id)}<span>${k.name}</span></button>`).join('')}</div>
  </div></section>
  ${S.settings.sample ? '<p class="banner">Đang xem vườn mẫu. Khi dùng thật, vào Cài đặt và bấm "Xoá vườn mẫu".</p><br>' : syncNote()}
  <div class="grid">
    <article class="card">
      <h2>Chi phí ${monthLabel(t).toLowerCase()} <a class="more" href="#chi-phi">Chi tiết</a></h2>
      <p class="big-num">${money(c.total)}</p>
      ${catBars(c)}
    </article>
    <article class="card">
      <h2>Ca làm hôm nay</h2>
      ${todays.length ? `<ul class="list">${todays.map(s => `<li class="tap" data-shift="${s.id}">${taskIcon(s.type)}<div class="main"><b>${esc(taskName(s.type))}</b><span class="small muted">${esc(plotNames(s))}</span></div><span class="end">${money(shiftTotal(s))}</span></li>`).join('')}</ul>`
        : '<p class="muted">Chưa ghi ca nào hôm nay. Bấm một việc ở trên để ghi nhanh.</p>'}
    </article>
    <article class="card">
      <h2>Việc sắp tới <a class="more" href="#lich">Lịch</a></h2>
      <ul class="list">
        ${wi.next ? `<li>${taskIcon('tuoi')}<div class="main"><b>${wi.left <= 0 ? 'Tới lịch tưới' : 'Tưới lần tới ' + fmtDay(wi.next)}</b><span class="small muted">Lần tưới trước ${fmtDM(wi.last)}${rainSoon >= 10 ? ` · dự báo mưa ${num(rainSoon)} mm trong 2 ngày, có thể hoãn` : ''}</span></div>${wi.left < 0 ? `<span class="badge low">Trễ ${-wi.left} ngày</span>` : ''}</li>` : ''}
        ${rem.map(r => `<li><span class="dot rem" style="background:var(--warn)"></span><div class="main"><b>${esc(r.title)}</b><span class="small muted">${fmtDay(r.date)}${r.plotId ? ' · ' + esc(byId('plots', r.plotId)?.name || '') : ''}</span></div>${r.date < t ? '<span class="badge low">Quá hạn</span>' : ''}<button class="btn sm" data-done="${r.id}">Xong</button></li>`).join('')}
        ${plans.map(p => planRow(p)).join('')}
      </ul>
      ${!rem.length && !wi.next && !plans.length ? '<p class="muted">Không có việc nào trong 7 ngày tới.</p>' : ''}
    </article>
    <article class="card">
      <h2>Kho sắp hết <a class="more" href="#kho">Kho</a></h2>
      ${low.length ? `<ul class="list">${low.map(i => `<li><div class="main"><b>${esc(i.name)}</b><span class="small muted">${+i.min > 0 ? `Báo khi còn ${num(i.min)} ${esc(i.unit)}` : 'Đã hết. Đặt mức báo sắp hết trong Kho'}</span></div><span class="badge low">Còn ${num(itemQty(i.id))} ${esc(i.unit)}</span></li>`).join('')}</ul>` : '<p class="muted">Kho còn đủ.</p>'}
    </article>
    <article class="card">
      <h2>Còn nợ công <a class="more" href="#nhan-cong">Nhân công</a></h2>
      <p class="big-num ${owe > 0 ? 'bad' : ''}">${money(owe)}</p>
      ${S.dealers.length ? `<p class="small" style="margin-top:8px">Nợ đại lý: <b class="${dOwe > 0 ? 'bad' : ''}">${money(dOwe)}</b> <button class="btn sm ghost" data-dealers>Xem</button></p>` : ''}
    </article>
    <article class="card">
      <h2>Trái đang nuôi <a class="more" href="#lich">Đợt hoa</a></h2>
      ${flo.length ? `<ul class="list">${flo.map(f => { const left = diffDays(t, harvestDate(f)); return `<li><div class="main"><b>${esc(byId('plots', f.plotId)?.name || 'Cả vườn')}: ${fruitAge(f)} ngày tuổi</b><span class="small muted">Ra hoa ${fmtDM(f.date)} · dự kiến thu ${fmtDM(harvestDate(f))}</span></div>${left <= 7 ? `<span class="badge warn">${left <= 0 ? 'Tới ngày thu' : 'Còn ' + left + ' ngày'}</span>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted">Chưa ghi đợt hoa nào.</p>'}
    </article>
  </div>`;

  root.onclick = async e => {
    if (planClick(e)) return;
    if (e.target.closest('[data-sync]')) return openSync();
    if (e.target.closest('[data-dealers]')) { showDealers(); location.hash = '#kho'; return; }
    const q = e.target.closest('[data-q]');
    // Thu hoạch: ghi số ký trước, kèm ca công hái nếu muốn
    if (q) return q.dataset.q === 'thu' ? openHarvest(null, { labor: true }) : openShift(null, { type: q.dataset.q });
    const s = e.target.closest('[data-shift]');
    if (s) return openShift(byId('shifts', s.dataset.shift));
    const d = e.target.closest('[data-done]');
    if (d) { await doneReminder(byId('reminders', d.dataset.done)); toast('Đã đánh dấu xong'); }
  };
}

export const plotNames = s => s.plotIds?.length ? s.plotIds.map(id => byId('plots', id)?.name || '?').join(', ') : 'Cả vườn';
