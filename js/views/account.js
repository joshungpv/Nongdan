// Tài khoản Nongdan (bản 2.0.0, chỉ hiện khi app chạy cùng máy chủ Nongdan):
// đăng nhập bằng số điện thoại và mật khẩu, tạo tài khoản, lấy lại mật khẩu bằng mã khôi phục, đồng bộ.
import { S, setSettings } from '../store.js';
import { esc } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { call, info } from '../cloudApi.js';
import * as cloud from '../cloud.js';
import { copyText } from '../ask.js';
import { openSync } from './sync.js';

export const CONSENT_VER = 1;
const when = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'chưa lần nào';
const v = (b, s) => b.querySelector(s)?.value.trim() || '';
const field = (id, label, type = 'text', extra = '') => `<label><span>${label}</span><input id="${id}" type="${type}" ${extra}></label>`;
const phoneField = field('ac-phone', 'Số điện thoại', 'tel', 'inputmode="tel" autocomplete="username" placeholder="VD 0912345678"');

// Lời đồng ý khi tạo tài khoản: lưu gì, ở đâu, ai giữ, giữ bao lâu, xoá thế nào. Ô "Tôi đồng ý" không đánh sẵn.
export function consentBox(i = {}) {
  return `<div class="consent" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0">
    <p class="small"><b>Dữ liệu tài khoản được lưu thế nào</b></p>
    <ul class="plain small">
      <li><b>Lưu gì:</b> số điện thoại, tên bạn nhập, cả sổ vườn và ảnh để mở được trên máy khác, và nhật ký đăng nhập để giữ an toàn tài khoản.</li>
      <li><b>Ở đâu, ai giữ:</b> máy chủ ${esc(i.dataLocation || 'của người cài Nongdan cho bạn')}. Người giữ dữ liệu: ${esc(i.dataContact || 'người quản lý máy chủ này')}.</li>
      <li><b>Giữ bao lâu:</b> tới khi bạn xoá tài khoản. Bản sao lưu của máy chủ tự xoá sau ${esc(String(i.backupDays || 14))} ngày.</li>
      <li><b>Xoá, lấy về:</b> trong Cài đặt, mục Tài khoản, lúc nào cũng được.</li>
    </ul>
    <label class="check"><input type="checkbox" id="ac-ok"> Tôi đồng ý lưu dữ liệu như trên</label>
    <p class="note"><a href="#du-lieu">Đọc thêm: Dữ liệu của bạn</a></p>
  </div>`;
}

// Nút Đồng bộ trên thanh đầu và mục Tài khoản trong Cài đặt đều mở hộp này
export async function openAccount() {
  if (cloud.loggedIn()) return status();
  if (!await info()) { toast('Chưa nối được máy chủ. Kiểm tra mạng rồi thử lại.'); return; }
  return login();
}

function status() {
  const st = cloud.getStatus(), u = st.user || {};
  const line = st.phase === 'syncing' ? 'Đang đồng bộ…'
    : st.error ? st.error
      : st.pending ? `Còn ${st.pending} thay đổi chưa gửi lên.`
        : `Đã đồng bộ lúc ${when(st.lastSync)}.`;
  const b = sheet('Tài khoản Nongdan', `
    <p><b>${esc(u.name || 'Tài khoản của bạn')}</b><br><span class="muted">${esc(u.phone || '')}</span></p>
    <p data-acline>${esc(line)}</p>
    ${st.overwritten ? `<p class="note">${st.overwritten} mục vừa ghi đè bản sửa ở máy khác. Máy chủ giữ bản cũ 30 ngày.</p>` : ''}
    <div class="row"><button class="btn pri" data-now ${st.phase === 'syncing' ? 'disabled' : ''}>Đồng bộ ngay</button><a class="btn" href="#cai-dat">Cài đặt tài khoản</a></div>
    <p class="note">Mọi thứ bạn ghi vẫn lưu trên máy này trước, có mạng thì tự gửi lên tài khoản và lấy về thay đổi từ máy khác.</p>
    <div class="row"><button class="btn" data-out>Đăng xuất trên máy này</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-now]')) {
      e.target.closest('[data-now]').disabled = true;
      b.querySelector('[data-acline]').textContent = 'Đang đồng bộ…';
      await cloud.syncNow();
      return status();
    }
    if (e.target.closest('[data-out]')) return logoutAsk();
  };
}

export async function logoutAsk() {
  const pending = cloud.getStatus().pending;
  if (pending && !await ask(`Còn ${pending} thay đổi chưa gửi lên tài khoản. Đăng xuất bây giờ thì các thay đổi đó chỉ còn trên máy này.`, 'Vẫn đăng xuất')) return;
  const wipe = await ask('Xoá luôn dữ liệu trên máy này? Dữ liệu trên tài khoản vẫn còn, đăng nhập lại là lấy về. Nên xoá nếu đây là máy mượn.', 'Xoá trên máy này');
  await cloud.logout({ wipe });
  closeSheet();
  toast(wipe ? 'Đã đăng xuất và xoá dữ liệu trên máy này' : 'Đã đăng xuất. Dữ liệu vẫn ở trên máy này.');
}

function login() {
  const b = sheet('Đăng nhập', `
    <p class="small">Đăng nhập để mở sổ vườn trên nhiều máy. Không có tài khoản thì app vẫn dùng bình thường trên máy này.</p>
    ${phoneField}
    ${field('ac-pass', 'Mật khẩu', 'password', 'autocomplete="current-password"')}
    <div class="row"><button class="btn pri" data-login>Đăng nhập</button><button class="btn" data-new>Tạo tài khoản</button></div>
    <p class="small"><button type="button" class="link" data-lost>Quên mật khẩu?</button> · <button type="button" class="link" data-sheets>Đồng bộ qua Google Sheets</button></p>`);
  b.onclick = async e => {
    if (e.target.closest('[data-new]')) return signup();
    if (e.target.closest('[data-lost]')) return recover();
    if (e.target.closest('[data-sheets]')) return openSync();
    const btn = e.target.closest('[data-login]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      const r = await call('POST', 'auth/login', { body: { phone: v(b, '#ac-phone'), password: b.querySelector('#ac-pass').value } });
      await after(r);
    } catch (err) { toast(err.message); }
    finally { btn.disabled = false; }
  };
}

async function signup() {
  const i = await info();
  if (i && i.allowSignup === false) return toast('Máy chủ này chưa cho tự tạo tài khoản. Nhờ người quản lý máy chủ tạo giúp.');
  const b = sheet('Tạo tài khoản', `
    ${field('ac-name', 'Tên của bạn (không bắt buộc)', 'text', 'autocomplete="name" placeholder="VD Anh Ba"')}
    ${phoneField}
    ${field('ac-pass', 'Mật khẩu (ít nhất 8 chữ)', 'password', 'autocomplete="new-password"')}
    ${consentBox(i || {})}
    <div class="row"><button class="btn pri" data-make>Tạo tài khoản</button><button class="btn" data-back>Đã có tài khoản</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-back]')) return login();
    const btn = e.target.closest('[data-make]');
    if (!btn || btn.disabled) return;
    if (!b.querySelector('#ac-ok').checked) return toast('Đọc rồi đánh dấu ô Tôi đồng ý để tạo tài khoản');
    btn.disabled = true;
    try {
      const r = await call('POST', 'auth/signup', { body: { name: v(b, '#ac-name'), phone: v(b, '#ac-phone'), password: b.querySelector('#ac-pass').value, consent: true, consentVer: CONSENT_VER } });
      await showCode(r.recoveryCode, 'Tài khoản đã tạo');
      await after(r);
    } catch (err) { toast(err.message); }
    finally { btn.disabled = false; }
  };
}

function recover() {
  const b = sheet('Quên mật khẩu', `
    <p class="small">Dùng mã khôi phục đã chép khi tạo tài khoản. Không còn mã thì nhờ người quản lý máy chủ đặt lại mật khẩu.</p>
    ${phoneField}
    ${field('ac-code', 'Mã khôi phục', 'text', 'autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX"')}
    ${field('ac-pass', 'Mật khẩu mới (ít nhất 8 chữ)', 'password', 'autocomplete="new-password"')}
    <div class="row"><button class="btn pri" data-go>Đặt mật khẩu mới</button><button class="btn" data-back>Quay lại</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-back]')) return login();
    const btn = e.target.closest('[data-go]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      const r = await call('POST', 'auth/recover', { body: { phone: v(b, '#ac-phone'), recoveryCode: v(b, '#ac-code'), newPassword: b.querySelector('#ac-pass').value } });
      await showCode(r.recoveryCode, 'Đã đặt mật khẩu mới', 'Mã khôi phục cũ không dùng được nữa. Đây là mã mới:');
      await after(r);
    } catch (err) { toast(err.message); }
    finally { btn.disabled = false; }
  };
}

// Mã khôi phục chỉ hiện một lần: chép hoặc ghi ra giấy
function showCode(code, title, lead = 'Quên mật khẩu thì cần mã này. Chép lại hoặc ghi ra giấy, cất kỹ. Mã chỉ hiện một lần.') {
  return new Promise(res => {
    const b = sheet(title, `<p>${esc(lead)}</p>
      <p class="code-big" style="font-size:1.5rem;font-weight:700;letter-spacing:2px;text-align:center" data-code>${esc(code)}</p>
      <div class="row"><button class="btn" data-copy>Chép mã</button><button class="btn pri" data-done>Đã cất mã</button></div>`);
    b.onclick = e => {
      if (e.target.closest('[data-copy]')) toast(copyText(code, b) ? 'Đã chép mã' : 'Chưa chép được, ghi ra giấy nhé');
      if (e.target.closest('[data-done]')) res(true);
    };
  });
}

// Sau khi đăng nhập: đồng ý lời mới nếu cần, rồi chọn cách đưa dữ liệu trên máy này vào tài khoản
async function after(r) {
  let u = r.user;
  if (u.needConsent && !await consent(r.token)) { await call('POST', 'auth/logout', { token: r.token }).catch(() => {}); closeSheet(); return; }
  if (u.needConsent) u = { ...u, needConsent: false, consentVer: CONSENT_VER };
  const me = await call('GET', 'me', { token: r.token });
  const remote = me.garden.rev > 0, sample = !!S.settings.sample, mine = cloud.localHasData() && !sample;
  let mode = remote ? 'replace' : 'upload';
  if (mine && remote) {
    mode = await ask('Tài khoản này đã có sổ vườn. Gộp sổ trên máy này vào tài khoản? Chọn Thôi để bỏ sổ trên máy này và lấy sổ của tài khoản.', 'Gộp vào tài khoản', false) ? 'upload' : 'replace';
    if (mode === 'replace' && !await ask('Bỏ sổ vườn trên máy này? Nếu chưa sao lưu thì không lấy lại được.', 'Bỏ, lấy sổ tài khoản')) { await call('POST', 'auth/logout', { token: r.token }).catch(() => {}); closeSheet(); return toast('Chưa đăng nhập. Sổ trên máy này giữ nguyên.'); }
  }
  if (sample) mode = 'replace';
  closeSheet();
  toast(mode === 'upload' && mine ? 'Đang đưa sổ vườn lên tài khoản…' : 'Đang lấy sổ vườn của tài khoản…');
  const ok = await cloud.begin(r.token, u, mode);
  if (sample) await setSettings({ sample: false });
  toast(ok ? 'Đã đăng nhập và đồng bộ' : 'Đã đăng nhập. Sẽ đồng bộ khi có mạng.');
}

function consent(tk) {
  return new Promise(res => {
    info().then(i => {
      const b = sheet('Đồng ý cách lưu dữ liệu', `${consentBox(i || {})}<div class="row"><button class="btn pri" data-ok>Đồng ý và tiếp tục</button><button class="btn" data-no>Thôi</button></div>`);
      b.onclick = async e => {
        if (e.target.closest('[data-no]')) return res(false);
        if (!e.target.closest('[data-ok]')) return;
        if (!b.querySelector('#ac-ok').checked) return toast('Đánh dấu ô Tôi đồng ý để tiếp tục');
        try { await call('POST', 'consent', { token: tk, body: { consent: true, consentVer: CONSENT_VER } }); res(true); }
        catch (err) { toast(err.message); }
      };
    });
  });
}

// Thẻ Tài khoản trong Cài đặt: chỉ hiện khi app chạy cùng máy chủ Nongdan
export function accountCard() {
  const st = cloud.getStatus();
  if (!st.server && !st.loggedIn) return '';
  const u = st.user || {};
  return `<article class="card">
      <h2>Tài khoản</h2>
      ${st.loggedIn
    ? `<p class="small"><b>${esc(u.name || 'Tài khoản của bạn')}</b> · ${esc(u.phone || '')}<br>${st.pending ? `Còn ${st.pending} thay đổi chưa gửi lên.` : `Đồng bộ gần nhất: ${when(st.lastSync)}.`}</p>
      <div class="row"><button class="btn sm pri" data-acc>Đồng bộ ngay</button><button class="btn sm" data-accout>Đăng xuất</button></div>
      <div class="row"><button class="btn sm" data-accman="pass">Đổi mật khẩu</button><button class="btn sm" data-accman="sessions">Máy đang đăng nhập</button></div>
      <div class="row"><button class="btn sm" data-accman="export">Tải dữ liệu tài khoản</button><button class="btn sm" data-accman="photos">Tải ảnh (.zip)</button></div>
      <div class="row"><button class="btn sm danger" data-accman="delete">Xoá tài khoản</button></div>`
    : `<p class="small">Đăng nhập để mở sổ vườn trên nhiều máy, đổi điện thoại không mất sổ, ảnh cũng được lưu.</p>
      <div class="row"><button class="btn sm pri" data-acc>Đăng nhập, tạo tài khoản</button></div>`}
    </article>`;
}
