// Màn hình Hôm nay
import { S, TASKS, costs, upcoming, plansDue, lowItems, itemQty, owedTotal, dealerOwedTotal, wateringInfo, activeFlowers, fruitAge, harvestDate, byId, taskName, shiftTotal, doneReminder, currentSeason } from '../store.js';
import { esc, today, fmtDayLong, fmtDM, fmtDay, money, monthLabel, monthEnd, num, diffDays, addDays } from '../util.js';
import { seasonReport, buyersOwing, owedByBuyersTotal, inStock, isFresh } from '../sales.js';
import { openSale } from './harvestForms.js';
import { openDry } from './dryForm.js';
import { taskIcon, icon } from '../icons.js';
import { catBars, toast, ask } from '../ui.js';
import { openShift } from './shiftForm.js';
import { openHarvest } from './harvestForms.js';
import { nowText, rainPast, rainNext } from '../weather.js';
import { loadSample } from '../sample.js';
import { openSync } from './sync.js';
import { showDealers } from './stock.js';
import { syncState, importFile } from '../backup.js';
import { downloadBackup, fileBackupLine, backupDue, restoredToast, askUndo } from '../fileBackup.js';
import { undoCardDue, undoLine, seenUndo } from '../restoreSafe.js';
import { planRow, planClick, openTemplate } from './plan.js';
import { openPhotoAsk } from '../askPhoto.js';
import * as cloud from '../cloud.js';
import { openAccount, openSignup } from './account.js';
import { setupCard, hideSetup, showSetup, postJobsRow } from './setupCard.js';
import { seasonGapCard, seasonGapClick } from './seasonNudge.js';

export const title = 'Hôm nay';

function welcome(root) {
  // Có máy chủ Nongdan: đăng nhập là cách chính để lấy sổ từ máy khác, nên nằm ngay dưới hai nút chính;
  // Google Sheets, file sao lưu và Excel gom vào mục gập lại. Không có máy chủ (GitHub Pages) thì để như cũ.
  const acc = cloud.getStatus().server;
  const ways = `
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
    </div>`;
  root.innerHTML = `<div class="welcome">
    <img class="logo" src="icons/logo.svg" alt="Nongdan">
    <h1>Nhật ký canh tác số cho nhà vườn</h1>
    <p class="muted">Ghi từng ca làm, kho phân thuốc, thu hoạch và tiền bán, để biết mỗi vụ lời lỗ bao nhiêu. ${cloud.loggedIn() ? 'Sổ vườn lưu trên máy này và trên tài khoản của bạn.' : 'Dữ liệu lưu ngay trên máy của bạn.'}</p>
    <div class="row" style="justify-content:center">
      <a class="btn pri" href="#cai-dat">Bắt đầu: thêm vườn, lô</a>
      <button class="btn" data-sample>Xem thử với vườn mẫu</button>
    </div>
    ${acc && !cloud.loggedIn() ? `<div class="acc-cta"><span class="small muted">Dùng trên nhiều máy?</span><button class="btn sm" data-acc>${icon('user')}Đăng nhập</button><button class="btn sm ghost" data-signup>Tạo tài khoản</button></div>` : ''}
    <p class="note">Vườn mẫu có sẵn vài lô, kho và ca làm để bấm thử. Xoá được trong Cài đặt. <a href="#du-lieu">Dữ liệu của bạn đi đâu?</a></p>
    ${acc ? `<details class="more-ways"><summary>Cách khác để lấy dữ liệu cũ</summary>${ways}</details>` : ways}
  </div>`;
  root.querySelector('#welcomeFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { if (await importFile(f, ask)) await restoredToast(); }
    catch (err) { toast(err.message || 'File không đọc được'); }
    e.target.value = '';
  };
  root.onclick = async e => {
    if (e.target.closest('[data-acc]')) return openAccount();
    if (e.target.closest('[data-signup]')) return openSignup();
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

// Có tài khoản: một dòng cho biết đồng bộ tới đâu
function cloudLine() {
  const c = cloud.getStatus();
  const hm = c.lastSync ? new Date(c.lastSync).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
  const msg = c.phase === 'syncing' ? cloud.progressText()
    : c.error ? c.error
      : c.pending ? `Còn ${c.pending} thay đổi chưa gửi lên tài khoản${c.phase === 'offline' ? ', sẽ gửi khi có mạng' : ''}.`
        : hm ? `Đã đồng bộ tài khoản lúc ${hm}.` : 'Chưa đồng bộ tài khoản.';
  return `<p class="small ${c.error ? 'bad' : 'muted'} sync-line" data-acc style="cursor:pointer">${esc(msg)}</p>`;
}

// Nhắc đồng bộ khi dữ liệu chỉ nằm trên máy này
function syncNote() {
  if (cloud.loggedIn()) return cloudLine();
  if (cloud.getStatus().server) {
    // Vừa bị đăng xuất (đổi mật khẩu ở máy khác, phiên hết hạn): nói rõ lý do thay cho lời mời đăng nhập chung chung
    let out = false; try { out = !!localStorage.getItem(cloud.OUT_KEY); } catch { /* bỏ qua */ }
    const msg = out ? cloud.OUT_WHY : 'Sổ vườn đang chỉ nằm trên máy này. Đăng nhập tài khoản để đổi máy không bị mất sổ.';
    return `<p class="banner sync-note"><span>${msg}</span><button class="btn sm" data-acc>Đăng nhập</button></p><br>`;
  }
  const st = syncState();
  const old = Date.now() - (S.settings.lastBackup || 0) > 3 * 864e5;
  if (st === 'ok' || (st === 'pending' && !old)) return '';
  if (st === 'pending') return '<p class="banner sync-note"><span>Đã hơn 3 ngày có thay đổi chưa đồng bộ lên Google Sheets.</span><button class="btn sm" data-sync>Đồng bộ</button></p><br>';
  // Chưa dùng Google Sheets: cách giữ sổ dễ nhất là tải file sao lưu, nhắc mỗi tháng
  if (!backupDue()) return '';
  return `<div class="banner sync-note"><span>Sổ vườn chỉ nằm trên máy này. Tải file sao lưu rồi cất vào "Cloud của tôi" trên Zalo hay Drive (đừng gửi vào nhóm), đổi máy không mất sổ. ${fileBackupLine()}</span>
    <p class="row"><button class="btn sm pri" data-filebak>Tải file sao lưu</button><button class="btn sm" data-sync>Dùng Google Sheets</button></p></div><br>`;
}

// Mùa hái: có ghi thu hoạch hay phơi trong 45 ngày qua
const picking = t => (S.sales || []).some(s => (s.kind === 'thu' || s.kind === 'phoi') && s.date >= addDays(t, -45) && s.date <= t);
// Đợt hoa đã bắt đầu hái (lô đó, hay cả vườn, có lần hái sau ngày ra hoa) thì thôi báo "trái đang nuôi"
const started = f => (S.sales || []).some(s => s.kind === 'thu' && s.date >= f.date && (!f.plotId || !(s.plotIds || []).length || s.plotIds.includes(f.plotId)));

function harvestCard() {
  const season = currentSeason();
  const ps = season ? seasonReport(season).products.filter(p => p.harvested || p.made) : [];
  const stock = inStock();
  const buyers = buyersOwing();
  const line = p => `${esc(p.product)}: ${[p.harvested ? `hái ${num(p.harvested)} kg` : '', p.made ? `phơi được ${num(p.made)} kg` : ''].filter(Boolean).join(', ')}`;
  return `<article class="card">
    <h2>Mùa hái${season ? ' ' + esc(season.name) : ''} <a class="more" href="#thu-hoach">Chi tiết</a></h2>
    ${ps.length ? `<ul class="list">${ps.map(p => `<li><span class="main">${line(p)}</span></li>`).join('')}</ul>` : ''}
    ${stock.length ? `<p class="small">Còn trong nhà: ${stock.map(x => `<b>${num(x.qty)} kg</b> ${esc(x.product)}`).join(', ')}.</p>` : ''}
    ${buyers.length ? `<p class="small">Người mua còn nợ: ${buyers.slice(0, 3).map(b => `${esc(b.name)} <b class="bad">${money(b.owed)}</b>`).join(', ')}${buyers.length > 3 ? `, và ${buyers.length - 3} người nữa` : ''}.</p>` : '<p class="small muted">Không ai còn nợ tiền bán.</p>'}
    <div class="row"><button class="btn sm" data-q="thu">+ Thu hoạch</button>${stock.some(x => isFresh(x.product)) ? '<button class="btn sm" data-dry>Phơi xong</button>' : ''}<button class="btn sm pri" data-sale>+ Bán</button></div>
  </article>`;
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
  const pick = picking(t);
  const flo = activeFlowers().filter(f => !started(f));
  const bOwe = owedByBuyersTotal();
  const w = S.settings.weather;
  const wl = w ? `${nowText()}${w.sample ? ' (số liệu mẫu)' : ''} · mưa 3 ngày qua ${num(rainPast(3))} mm` : 'Chưa có thời tiết. Chọn vị trí vườn ở mục Thời tiết.';
  const rainSoon = rainNext(2);
  const jobsRow = postJobsRow();

  root.innerHTML = `
  <section class="hero"><div class="hero-in">
    <p class="hero-date">${fmtDayLong(t)}</p>
    <h1>${esc(S.settings.gardenName)}</h1>
    <p class="hero-w">${esc(wl)}</p>
    <div class="quick">${TASKS.slice(0, 6).map(k => `<button class="q" data-q="${k.id}">${taskIcon(k.id)}<span>${k.name}</span></button>`).join('')}</div>
  </div></section>
  <p class="row photo-ask"><button class="btn sm" data-photoask>Cây có dấu hiệu lạ? Chụp ảnh hỏi</button></p>
  ${undoCardDue() ? `<div class="banner sync-note"><span>${esc(undoLine())} Nếu lỡ mở nhầm file người khác gửi, bấm Lấy lại sổ cũ.</span>
    <p class="row"><button class="btn sm pri" data-undoopen>Lấy lại sổ cũ</button><button class="btn sm" data-undook>Đúng, giữ sổ này</button></p></div><br>` : ''}
  ${S.settings.sample ? '<p class="banner">Đang xem vườn mẫu. Khi dùng thật, vào Cài đặt và bấm "Xoá vườn mẫu".</p><br>' : syncNote()}
  <div class="grid">
    ${setupCard()}
    ${S.settings.sample ? '' : seasonGapCard()}
    ${pick ? harvestCard() : ''}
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
        ${jobsRow}
      </ul>
      ${!rem.length && !wi.next && !plans.length && !jobsRow ? '<p class="muted">Không có việc nào trong 7 ngày tới.</p>' : ''}
      ${S.plans.length || S.settings.sample || showSetup() ? '' : '<p class="small" style="margin-top:8px">Chưa có kế hoạch năm. Lập theo mẫu của cây trong vườn rồi sửa lại cho hợp. <button class="btn sm" data-plantpl>Lập kế hoạch theo mẫu</button></p>'}
    </article>
    <article class="card">
      <h2>Kho sắp hết <a class="more" href="#kho">Kho</a></h2>
      ${low.length ? `<ul class="list">${low.map(i => `<li><div class="main"><b>${esc(i.name)}</b><span class="small muted">${+i.min > 0 ? `Báo khi còn ${num(i.min)} ${esc(i.unit)}` : 'Đã hết. Đặt mức báo sắp hết trong Kho'}</span></div><span class="badge low">Còn ${num(itemQty(i.id))} ${esc(i.unit)}</span></li>`).join('')}</ul>` : S.items.length ? '<p class="muted">Kho còn đủ.</p>' : '<p class="muted">Kho chưa có hàng. Mua phân thuốc về thì bấm Kho › Nhập hàng.</p>'}
    </article>
    <article class="card">
      <h2>Còn nợ công <a class="more" href="#nhan-cong">Nhân công</a></h2>
      <p class="big-num ${owe > 0 ? 'bad' : ''}">${money(owe)}</p>
      ${bOwe > 0 && !pick ? `<p class="small" style="margin-top:8px">Người mua còn nợ bạn: <b>${money(bOwe)}</b> <a class="btn sm ghost" href="#thu-hoach">Xem</a></p>` : ''}
      ${S.dealers.length ? `<p class="small" style="margin-top:8px">Nợ đại lý: <b class="${dOwe > 0 ? 'bad' : ''}">${money(dOwe)}</b> <button class="btn sm ghost" data-dealers>Xem</button></p>` : ''}
    </article>
    ${!flo.length && (pick || !S.plots.some(p => p.crop === 'sau_rieng')) ? '' : `<article class="card">
      <h2>Trái đang nuôi <a class="more" href="#lich">Đợt hoa</a></h2>
      ${flo.length ? `<ul class="list">${flo.map(f => { const left = diffDays(t, harvestDate(f)); return `<li><div class="main"><b>${esc(byId('plots', f.plotId)?.name || 'Cả vườn')}: ${fruitAge(f)} ngày tuổi</b><span class="small muted">Ra hoa ${fmtDM(f.date)} · dự kiến thu ${fmtDM(harvestDate(f))}</span></div>${left <= 7 ? `<span class="badge warn">${left <= 0 ? 'Tới ngày thu' : 'Còn ' + left + ' ngày'}</span>` : ''}</li>`; }).join('')}</ul>` : '<p class="muted">Chưa ghi đợt hoa nào.</p>'}
    </article>`}
  </div>`;

  root.onclick = async e => {
    if (planClick(e) || seasonGapClick(e)) return;
    if (e.target.closest('[data-filebak]')) return downloadBackup();
    if (e.target.closest('[data-undoopen]')) return askUndo();
    if (e.target.closest('[data-undook]')) { await seenUndo(); toast('Đã giữ sổ này. Sổ cũ vẫn lấy lại được ở Cài đặt trong 30 ngày.'); return render(root); }
    if (e.target.closest('[data-sync]')) return openSync();
    if (e.target.closest('[data-acc]')) return openAccount();
    if (e.target.closest('[data-photoask]')) return openPhotoAsk({});
    if (e.target.closest('[data-plantpl]')) return openTemplate();
    if (e.target.closest('[data-setuphide]')) { await hideSetup(); return toast('Đã ẩn. Các mục vẫn ở Mục khác.'); }
    if (e.target.closest('[data-dealers]')) { showDealers(); location.hash = '#kho'; return; }
    if (e.target.closest('[data-sale]')) return openSale();
    if (e.target.closest('[data-dry]')) return openDry();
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
