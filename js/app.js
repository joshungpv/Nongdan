// Khởi động app: nạp dữ liệu, vẽ khung, điều hướng theo #tên-mục
import { S, load, onChange, save, remove } from './store.js';
import { fixUseMoves } from './stockFix.js';
import { onDbWait } from './db.js';
import { $, esc } from './util.js';
import { icon } from './icons.js';
import { sheet, closeSheet, toast, moneyTyping } from './ui.js';
import * as today from './views/today.js';
import * as shifts from './views/shifts.js';
import * as stock from './views/stock.js';
import * as recipes from './views/recipes.js';
import * as labor from './views/labor.js';
import * as costs from './views/costs.js';
import * as calendar from './views/calendar.js';
import * as plan from './views/plan.js';
import * as weather from './views/weatherView.js';
import * as guide from './views/guide.js';
import * as settings from './views/settings.js';
import * as importView from './views/importView.js';
import * as team from './views/team.js';
import * as harvest from './views/harvest.js';
import * as privacy from './views/privacy.js';
import * as postMap from './views/postMap.js';
import { openShift } from './views/shiftForm.js';
import { seedGuide, addNewGuide } from './views/guide.js';
import { refresh as refreshWeather, stale } from './weather.js';
import { autoBackup, syncState } from './backup.js';
import { recentFileBackup } from './fileBackup.js';
import { openSync, openLink } from './views/sync.js';
import { watchUpdates, updateBar } from './update.js';
import { initErrorLog, logError } from './errlog.js';
import { initLock } from './appLock.js';
import { forgotLock } from './views/lockForgot.js';
import * as cloud from './cloud.js';
import { info } from './cloudApi.js';
import { openAccount, initial } from './views/account.js';

const NAV = [
  ['hom-nay', 'Hôm nay', 'home', today],
  ['nhat-ky', 'Nhật ký', 'book', shifts],
  ['kho', 'Kho', 'box', stock],
  ['cong-thuc', 'Công thức', 'flask', recipes],
  ['nhan-cong', 'Nhân công', 'users', labor],
  ['chi-phi', 'Chi phí', 'chart', costs],
  ['thu-hoach', 'Thu hoạch & bán', 'thu', harvest],
  ['so-do', 'Sơ đồ trụ', 'map', postMap],
  ['lich', 'Lịch', 'cal', calendar],
  ['ke-hoach', 'Kế hoạch', 'plan', plan],
  ['thoi-tiet', 'Thời tiết', 'cloud', weather],
  ['cam-nang', 'Cẩm nang', 'leaf', guide],
  ['nhom', 'Nhóm', 'team', team],
  ['nhap-file', 'Nhập từ Excel', 'sheet', importView],
  ['cai-dat', 'Cài đặt', 'gear', settings],
  ['du-lieu', 'Dữ liệu của bạn', 'lock', privacy]
];
const BOTTOM = ['hom-nay', 'nhat-ky', '+', 'chi-phi', 'menu'];
let cur = null;

function frame() {
  $('#side').innerHTML = NAV.map(([id, n, ic]) => `<a href="#${id}" data-nav="${id}">${icon(ic)}<span>${n}</span></a>`).join('');
  $('#bottom').innerHTML = BOTTOM.map(id => {
    if (id === '+') return `<button type="button" class="plus" data-add aria-label="Thêm ca làm"><span>${icon('plus')}</span><span>Thêm ca</span></button>`;
    if (id === 'menu') return `<button type="button" data-menu>${icon('menu')}<span>Mục khác</span></button>`;
    const [, n, ic] = NAV.find(x => x[0] === id);
    return `<a href="#${id}" data-nav="${id}">${icon(ic)}<span>${n}</span></a>`;
  }).join('');
  $('#bottom').onclick = e => {
    if (e.target.closest('[data-add]')) openShift(null);
    if (e.target.closest('[data-menu]')) openMenu();
  };
  $('#addTop').onclick = () => openShift(null);
  // Có máy chủ Nongdan thì nút Đồng bộ mở Tài khoản, không thì mở Đồng bộ Google Sheets như bản 1.x
  // Bấm ngay lúc vừa mở app, khi chưa hỏi xong máy chủ: chờ câu trả lời (đã hỏi sẵn lúc mở) rồi mới chọn hộp nào
  $('#syncTop').onclick = async () => (cloud.getStatus().server || await info()) ? openAccount() : openSync();
}

// Nút trên thanh đầu. Có máy chủ Nongdan: là nút tài khoản (chưa đăng nhập thì ghi Đăng nhập; đã đăng nhập thì là
// vòng tròn chữ cái đầu của tên, chấm cam khi còn thay đổi chưa gửi). Không có máy chủ: nút Đồng bộ Google Sheets như 1.x,
// chấm cam khi còn thay đổi chưa đưa lên Sheets.
function syncBadge() {
  const b = $('#syncTop');
  const c = cloud.getStatus();
  b.classList.toggle('account', !!c.server || cloud.loggedIn());
  if (cloud.loggedIn()) {
    const u = c.user || {}, ch = initial(u);
    b.dataset.state = c.error || c.pending || c.phase === 'syncing' ? 'pending' : 'ok';
    const st = c.error || (c.pending ? `còn ${c.pending} thay đổi chưa gửi lên` : 'đã đồng bộ');
    b.title = `Tài khoản ${u.name || u.phone || ''}: ${st}`;
    b.setAttribute('aria-label', b.title);
    b.innerHTML = `<span class="avatar">${ch ? esc(ch) : icon('user')}</span><span class="acc-word">Tài khoản</span>`;
    return;
  }
  if (c.server) {
    b.dataset.state = 'idle';
    b.title = 'Đăng nhập tài khoản Nongdan';
    b.setAttribute('aria-label', b.title);
    b.innerHTML = `${icon('user')}<span>Đăng nhập</span>`;
    return;
  }
  const st = syncState();
  const hasData = S.plots.length || S.shifts.length || S.items.length;
  // Không dùng Google Sheets mà đã tải file sao lưu gần đây thì không chấm cam: sổ đã có bản cất
  const fileOk = st === 'off' && recentFileBackup();
  b.dataset.state = st === 'ok' || fileOk ? 'ok' : (hasData && !S.settings.sample ? 'pending' : 'idle');
  b.title = fileOk ? 'Đã tải file sao lưu gần đây. Chưa đồng bộ Google Sheets' : st === 'off' ? 'Chưa đồng bộ Google Sheets' : st === 'ok' ? 'Đã đồng bộ Google Sheets' : 'Có thay đổi chưa đồng bộ';
  b.setAttribute('aria-label', 'Đồng bộ Google Sheets');
  b.innerHTML = `${icon('sync')}<span>Đồng bộ</span>`;
}

function openMenu() {
  const b = sheet('Các mục', `<div class="menu-grid">${NAV.map(([id, n, ic]) => `<a href="#${id}">${icon(ic)}<span>${esc(n)}</span></a>`).join('')}</div>`);
  b.onclick = e => { if (e.target.closest('a')) closeSheet(); };
}

// Link mở nhanh từ tab Kết nối Nongdan của bảng tính: bỏ mã khỏi thanh địa chỉ rồi hỏi nối
function onHash() {
  const h = location.hash;
  if (!h.startsWith('#ket-noi?')) return route();
  window.history.replaceState(null, '', location.pathname + location.search + '#hom-nay');
  route();
  openLink(h);
}

function route() {
  const id = location.hash.slice(1) || 'hom-nay';
  const r = NAV.find(n => n[0] === id) || NAV[0];
  const changed = cur !== r;
  cur = r;
  document.querySelectorAll('[data-nav]').forEach(a => a.setAttribute('aria-current', a.dataset.nav === r[0] ? 'page' : 'false'));
  document.title = r[0] === 'hom-nay' ? 'Nongdan' : `${r[1]} · Nongdan`;
  if (changed) closeSheet();
  draw();
  if (changed) window.scrollTo(0, 0);
}

function draw() {
  if (!cur) return; // chưa mở màn nào (app đang khởi động)
  const y = window.scrollY;
  const main = $('#view');
  try { cur[3].render(main); }
  catch (e) { console.error(e); logError(e, 'mở màn ' + cur[0]); main.innerHTML = `<p class="empty">Có lỗi khi mở mục này: ${esc(e.message)}</p>`; }
  window.scrollTo(0, y);
}

async function start() {
  initErrorLog(() => [S.settings.sheetUrl, S.settings.sheetKey, S.settings.team?.url, S.settings.team?.code]);
  frame();
  onDbWait(() => {
    $('#view').innerHTML = '<p class="empty">Nongdan đang mở ở thẻ hoặc cửa sổ khác bằng bản cũ, nên chưa mở được sổ ở đây. Đóng các thẻ Nongdan khác (hoặc tải lại chúng), sổ sẽ tự mở. Sổ trên máy không mất.</p>';
  }, () => {
    $('#sheet')?.open && $('#sheet').close();
    $('#view').innerHTML = '<p class="empty">Nongdan vừa mở bản mới ở thẻ khác. Bấm Tải lại để dùng tiếp, sổ trên máy không mất.</p><p class="row" style="justify-content:center"><button class="btn pri" id="reloadOld">Tải lại</button></p>';
    $('#reloadOld').onclick = () => location.reload();
  });
  try { await load(); }
  catch (e) { logError(e, 'mở dữ liệu'); $('#view').innerHTML = `<p class="empty">Không mở được dữ liệu trên máy: ${esc(e.message)}</p>`; return; }
  if (!S.settings.guideSeeded && !S.guide.length) await seedGuide();
  else await addNewGuide();
  await fixUseMoves(S, { save, remove }).catch(e => logError(e, 'soát kho')); // sổ đã bị trừ kho hai lần (bản cũ) thì sửa
  onChange(draw);
  onChange(syncBadge);
  await cloud.init().catch(e => logError(e, 'mở tài khoản'));
  // Trạng thái đồng bộ đổi: vẽ lại nút và màn Hôm nay, Cài đặt (trừ khi đang gõ dở)
  cloud.onStatus(() => {
    syncBadge();
    // Đang gửi, lấy về: chỉ đổi dòng tiến độ, không vẽ lại cả màn (sổ lớn vẽ lại tốn gần một giây)
    const line = $('#view .sync-line');
    if (cloud.getStatus().phase === 'syncing' && line) { line.textContent = cloud.progressText(); return; }
    const typing = document.activeElement?.matches('input,textarea,select') || $('#sheet')?.open;
    if (!typing && ['hom-nay', 'cai-dat', 'du-lieu'].includes(cur?.[0])) draw();
  });
  syncBadge();
  document.addEventListener('rerender', draw);
  document.addEventListener('input', moneyTyping, true);
  window.addEventListener('hashchange', onHash);
  onHash();
  initLock(forgotLock); // khoá bằng mã nếu đã đặt ở Cài đặt (máy dùng chung)

  if (navigator.onLine && S.settings.lat != null && stale(3)) refreshWeather().catch(() => {});
  autoBackup();
  window.addEventListener('online', () => { toast('Đã có mạng'); autoBackup(); });
  window.addEventListener('offline', () => toast('Mất mạng. App vẫn ghi chép bình thường.'));

  try {
    if ('serviceWorker' in navigator && window.isSecureContext && window.self === window.top) watchUpdates(navigator.serviceWorker, () => updateBar(), () => location.reload());
  } catch (e) { /* trình duyệt không hỗ trợ chạy không mạng */ }
}

start();
