// Tài khoản Nongdan (bản 2.0.0, chỉ hiện khi app chạy cùng máy chủ Nongdan):
// đăng nhập bằng số điện thoại và mật khẩu, tạo tài khoản, lấy lại mật khẩu bằng mã khôi phục, đồng bộ.
import { S } from '../store.js';
import { esc } from '../util.js';
import { sheet, closeSheet, ask, choose, toast } from '../ui.js';
import { call, info, myLabel } from '../cloudApi.js';
import * as cloud from '../cloud.js';
import { copyText } from '../ask.js';
import { ownInSample, dropSample } from '../sampleWipe.js';
import { openLost } from './conflicts.js';
import { icon } from '../icons.js';

export const CONSENT_VER = 1;
const when = t => t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : 'chưa lần nào';
const v = (b, s) => b.querySelector(s)?.value.trim() || '';
const field = (id, label, type = 'text', extra = '') => `<label><span>${label}</span><input id="${id}" type="${type}" ${extra}></label>`;
const phoneField = field('ac-phone', 'Số điện thoại', 'tel', 'inputmode="tel" autocomplete="username" placeholder="VD 0912345678" required');
// Ô mật khẩu có nút con mắt để xem lại chữ đã gõ; extra là phần chữ nhỏ bên phải nhãn (như Quên mật khẩu?)
const passField = (label, auto, extra = '') => `<label class="pw"><span class="pw-head"><span>${label}</span>${extra}</span>
    <span class="pw-box"><input id="ac-pass" type="password" autocomplete="${auto}" required><button type="button" class="icon pw-eye" data-eye aria-label="Hiện mật khẩu" aria-pressed="false">${icon('eye')}</button></span></label>`;

// Chữ cái đầu của tên gọi (chữ cuối trong tên, như Anh Ba → B) để vẽ vòng tròn tài khoản
export function initial(u = {}) {
  const w = String(u.name || '').trim().split(/\s+/).pop() || '';
  return w ? w[0].toLocaleUpperCase('vi') : '';
}

// Các hộp đăng nhập là một form: bấm Enter là gửi, iPhone và Android gợi ý lưu mật khẩu.
// Nút con mắt hiện, ẩn mật khẩu. Trả về hàm gắn việc gửi form.
function formSheet(title, html, onSubmit, onClick) {
  const b = sheet(title, `<form class="auth" novalidate>${html}</form>`);
  const f = b.querySelector('form');
  // Lỗi (sai mật khẩu, thiếu đồng ý…) ghi ngay trên nút gửi, ở lại tới khi gõ lại, không chỉ hiện chớp nhoáng
  const err = document.createElement('p');
  err.className = 'form-err'; err.setAttribute('role', 'alert'); err.hidden = true;
  f.querySelector('button[type=submit]')?.before(err);
  f.oninput = () => { err.hidden = true; };
  f.onsubmit = async e => {
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    err.hidden = true;
    try { await onSubmit(b); } catch (x) { err.textContent = x.message; err.hidden = false; } finally { btn.disabled = false; }
  };
  b.onclick = e => {
    const eye = e.target.closest('[data-eye]');
    if (eye) {
      const inp = /** @type {HTMLInputElement} */ (eye.parentElement.querySelector('input'));
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      return;
    }
    return onClick?.(e);
  };
  return b;
}

// Lời đồng ý khi tạo tài khoản: lưu gì, ở đâu, ai giữ, giữ bao lâu, xoá thế nào. Ô "Tôi đồng ý" không đánh sẵn.
export function consentBox(i = {}) {
  return `<div class="consent">
    <p class="small">Sổ vườn và ảnh của bạn được lưu trên máy chủ ${esc(i.dataLocation || 'của người cài Nongdan cho bạn')}, do ${esc(i.dataContact || 'người quản lý máy chủ này')} giữ. Bạn xoá lúc nào cũng được.</p>
    <details><summary class="small">Xem chi tiết lưu gì, giữ bao lâu</summary>
    <ul class="plain small">
      <li><b>Lưu gì:</b> số điện thoại, tên bạn nhập, cả sổ vườn và ảnh để mở được trên máy khác, và nhật ký đăng nhập để giữ an toàn tài khoản.</li>
      <li><b>Ở đâu, ai giữ:</b> máy chủ ${esc(i.dataLocation || 'của người cài Nongdan cho bạn')}. Người giữ dữ liệu: ${esc(i.dataContact || 'người quản lý máy chủ này')}.</li>
      <li><b>Giữ bao lâu:</b> tới khi bạn xoá tài khoản. Bản sao lưu của máy chủ tự xoá sau ${esc(String(i.backupDays || 14))} ngày.</li>
      <li><b>Xoá, lấy về:</b> trong Cài đặt, mục Tài khoản, lúc nào cũng được.</li>
    </ul>
    <p class="note"><a href="#du-lieu">Đọc thêm: Dữ liệu của bạn</a></p>
    </details>
    <label class="check"><input type="checkbox" id="ac-ok"> Tôi đồng ý lưu dữ liệu như trên</label>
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
  const line = st.phase === 'syncing' ? cloud.progressText()
    : st.error ? st.error
      : st.pending ? `Còn ${st.pending} thay đổi chưa gửi lên.`
        : `Đã đồng bộ lúc ${when(st.lastSync)}.`;
  const b = sheet('Tài khoản Nongdan', `
    ${accHead(u, `<span data-acline>${esc(line)}</span>`)}
    ${cloud.lostList().length ? `<p class="note">${cloud.lostList().length} mục vừa ghi đè bản sửa ở máy khác. Máy chủ giữ bản kia 30 ngày. <button type="button" class="link" data-lost>Xem, chọn giữ bản nào</button></p>` : ''}
    <button class="btn pri wide" data-now ${st.phase === 'syncing' ? 'disabled' : ''}>Đồng bộ ngay</button>
    <p class="note">${myLabel() ? `Máy này tên <b>${esc(myLabel())}</b>. ` : 'Nhiều người dùng chung tài khoản? Vào Quản lý tài khoản › Tên máy này, đặt tên (VD Máy anh Lộc) để biết ai ghi ca nào. '}Mọi thứ bạn ghi vẫn lưu trên máy này trước, có mạng thì tự gửi lên tài khoản và lấy về thay đổi từ máy khác.</p>
    <div class="acc-foot"><a class="btn sm" href="#cai-dat" data-set>Quản lý tài khoản</a><button class="btn sm" data-out>Đăng xuất trên máy này</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-now]')) {
      e.target.closest('[data-now]').disabled = true;
      b.querySelector('[data-acline]').textContent = 'Đang đồng bộ…';
      await cloud.syncNow();
      return status();
    }
    if (e.target.closest('[data-out]')) return logoutAsk();
    if (e.target.closest('[data-lost]')) return openLost();
    if (e.target.closest('[data-set]')) closeSheet();
  };
}

// Đầu thẻ tài khoản: vòng tròn chữ cái, tên, số điện thoại, dòng trạng thái
function accHead(u, line) {
  const ch = initial(u);
  return `<div class="acc-head"><span class="avatar" aria-hidden="true">${ch ? esc(ch) : icon('user')}</span>
    <div><b>${esc(u.name || 'Tài khoản của bạn')}</b><span class="small muted">${esc(u.phone || '')}</span><span class="small">${line}</span></div></div>`;
}

export async function logoutAsk() {
  const pending = cloud.getStatus().pending;
  if (pending && !await ask(`Còn ${pending} thay đổi chưa gửi lên tài khoản. Đăng xuất bây giờ thì các thay đổi đó chỉ còn trên máy này.`, 'Vẫn đăng xuất')) return;
  // Ba lựa chọn rõ ràng: trước đây nút "Thôi" vẫn đăng xuất (chỉ là giữ sổ), người bấm để huỷ bị đăng xuất mà không biết
  const c = await choose('Đăng xuất trên máy này? Sổ trên tài khoản vẫn còn, đăng nhập lại là lấy về. Máy mượn thì nên xoá sổ trên máy.',
    [{ label: 'Không đăng xuất' }, { label: 'Đăng xuất, giữ sổ trên máy', kind: 'pri' }, { label: 'Đăng xuất và xoá sổ trên máy', kind: 'danger' }]);
  if (c < 1) return;
  const wipe = c === 2;
  await cloud.logout({ wipe });
  localStorage.removeItem(CODE_FLAG);
  closeSheet();
  toast(wipe ? 'Đã đăng xuất và xoá dữ liệu trên máy này' : 'Đã đăng xuất. Dữ liệu vẫn ở trên máy này.');
}

const outWhy = () => { try { return !!localStorage.getItem(cloud.OUT_KEY); } catch { return false; } };

function login() {
  formSheet('Đăng nhập', `
    ${outWhy() ? `<p class="note warn" data-outwhy>${esc(cloud.OUT_WHY)}</p>` : '<p class="small muted">Đăng nhập để mở sổ vườn trên nhiều máy. Không có tài khoản thì app vẫn dùng bình thường trên máy này.</p>'}
    ${phoneField}
    ${passField('Mật khẩu', 'current-password', '<button type="button" class="link small" data-lost>Quên mật khẩu?</button>')}
    <button type="submit" class="btn pri wide" data-login>Đăng nhập</button>
    <p class="auth-alt">Chưa có tài khoản? <button type="button" class="link" data-new>Tạo tài khoản</button></p>`,
  async b => after(await call('POST', 'auth/login', { body: { phone: v(b, '#ac-phone'), password: b.querySelector('#ac-pass').value } })),
  e => {
    if (e.target.closest('[data-new]')) return signup();
    if (e.target.closest('[data-lost]')) return recover();
  });
}

async function signup() {
  const i = await info();
  if (i && i.allowSignup === false) return toast('Máy chủ này chưa cho tự tạo tài khoản. Nhờ người quản lý máy chủ tạo giúp.');
  formSheet('Tạo tài khoản', `
    ${phoneField}
    ${passField('Mật khẩu (ít nhất 8 ký tự)', 'new-password')}
    ${field('ac-name', 'Tên gọi (không bắt buộc)', 'text', 'autocomplete="name" placeholder="VD Anh Ba"')}
    ${consentBox(i || {})}
    <button type="submit" class="btn pri wide" data-make>Tạo tài khoản</button>
    <p class="auth-alt">Đã có tài khoản? <button type="button" class="link" data-back>Đăng nhập</button></p>`,
  async b => {
    // Báo hết chỗ còn thiếu một lần, không bắt bấm nhiều lần mới biết
    const bad = [];
    if (!/^(0\d{9}|84\d{9})$/.test(v(b, '#ac-phone').replace(/\D/g, ''))) bad.push('Số điện thoại cần đủ 10 số, VD 0912345678');
    if (b.querySelector('#ac-pass').value.length < 8) bad.push('Mật khẩu cần ít nhất 8 ký tự');
    if (!b.querySelector('#ac-ok').checked) bad.push('Đọc rồi đánh dấu ô Tôi đồng ý');
    if (bad.length) throw new Error(bad.join('. ') + '.');
    const r = await call('POST', 'auth/signup', { body: { name: v(b, '#ac-name'), phone: v(b, '#ac-phone'), password: b.querySelector('#ac-pass').value, consent: true, consentVer: CONSENT_VER } });
    await thenCode(r, 'Tài khoản đã tạo');
  },
  e => { if (e.target.closest('[data-back]')) return login(); });
}

function recover() {
  formSheet('Quên mật khẩu', `
    <p class="small muted">Dùng mã khôi phục đã chép khi tạo tài khoản. Không còn mã thì nhờ người quản lý máy chủ đặt lại mật khẩu.</p>
    ${phoneField}
    ${field('ac-code', 'Mã khôi phục', 'text', 'autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX"')}
    ${passField('Mật khẩu mới (ít nhất 8 ký tự)', 'new-password')}
    <button type="submit" class="btn pri wide" data-go>Đặt mật khẩu mới</button>
    <p class="auth-alt"><button type="button" class="link" data-back>Quay lại đăng nhập</button></p>`,
  async b => {
    const r = await call('POST', 'auth/recover', { body: { phone: v(b, '#ac-phone'), recoveryCode: v(b, '#ac-code'), newPassword: b.querySelector('#ac-pass').value } });
    await thenCode(r, 'Đã đặt mật khẩu mới', 'Mã khôi phục cũ không dùng được nữa. Đây là mã mới:');
  },
  e => { if (e.target.closest('[data-back]')) return login(); });
}

// Đăng nhập trước rồi mới hiện mã khôi phục: lỡ tắt app ở màn mã thì máy vẫn đã đăng nhập.
// Chưa bấm "Đã cất mã" thì Cài đặt nhắc, và có nút tạo mã mới.
const CODE_FLAG = 'nongdan-codeUnsaved';
export const codeUnsaved = () => !!localStorage.getItem(CODE_FLAG);
async function thenCode(r, title, lead) {
  localStorage.setItem(CODE_FLAG, '1');
  await after(r);
  if (cloud.loggedIn()) return showCode(r.recoveryCode, title, lead);
  localStorage.removeItem(CODE_FLAG);
  // Quên mật khẩu rồi chọn "Không đăng nhập": máy chủ đã đổi mật khẩu và mã khôi phục, nên vẫn phải cho xem mã mới
  if (lead) await showCode(r.recoveryCode, title, `Mật khẩu mới đã dùng được. Máy này chưa đăng nhập, sổ trên máy giữ nguyên. ${lead}`);
}

// Mã khôi phục chỉ hiện một lần: chép hoặc ghi ra giấy
export function showCode(code, title, lead = 'Quên mật khẩu thì cần mã này. Chép lại hoặc ghi ra giấy, cất kỹ. Mã chỉ hiện một lần.') {
  return new Promise(res => {
    const b = sheet(title, `<p>${esc(lead)}</p>
      <p class="code-big" style="font-size:1.5rem;font-weight:700;letter-spacing:2px;text-align:center" data-code>${esc(code)}</p>
      <div class="row"><button class="btn" data-copy>Chép mã</button><button class="btn pri" data-done>Đã cất mã</button></div>`);
    b.onclick = e => {
      if (e.target.closest('[data-copy]')) toast(copyText(code, b) ? 'Đã chép mã' : 'Chưa chép được, ghi ra giấy nhé');
      if (e.target.closest('[data-done]')) { localStorage.removeItem(CODE_FLAG); closeSheet(); res(true); toast('Đã cất mã khôi phục'); }
    };
    // Đóng bằng dấu ✕ hay Esc: máy đã đăng nhập rồi, chỉ còn nhắc cất mã trong Cài đặt
    onClosed(() => res(true));
  });
}

// Gọi fn một lần khi hộp đang mở bị đóng (dấu ✕, Esc, hay mở hộp khác). Lời hứa đã xong thì gọi thêm cũng không sao.
function onClosed(fn) {
  const d = /** @type {HTMLDialogElement} */ (document.querySelector('#sheet'));
  d.addEventListener('close', fn, { once: true });
}

// Sau khi đăng nhập: đồng ý lời mới nếu cần, rồi chọn cách đưa dữ liệu trên máy này vào tài khoản
async function after(r) {
  let u = r.user;
  if (u.needConsent && !await consent(r.token)) { await call('POST', 'auth/logout', { token: r.token }).catch(() => {}); closeSheet(); return; }
  if (u.needConsent) u = { ...u, needConsent: false, consentVer: CONSENT_VER };
  const me = await call('GET', 'me', { token: r.token });
  // Đang xem vườn mẫu: phần mẫu không lên tài khoản, nhưng phần bà con tự ghi trong lúc xem thử (VD thêm lô thật) thì giữ.
  // Trước đây tạo tài khoản lúc đang xem vườn mẫu là xoá sạch sổ trên máy, mất cả lô tự thêm.
  const sample = !!S.settings.sample, own = sample ? ownInSample() : null;
  const remote = me.garden.rev > 0, mine = sample ? !!own?.keep.length : cloud.localHasData();
  const ownText = own?.keep.length ? (own.text || 'phần bạn tự ghi') : '';
  let mode = remote ? 'replace' : 'upload';
  if (mine && remote) {
    // Không dùng nút "Thôi" để chọn bỏ sổ trên máy: bấm Thôi ai cũng hiểu là huỷ
    const c = await choose(sample ? `Tài khoản này đã có sổ vườn. Trên máy này có ${ownText} bạn tự ghi lúc xem vườn mẫu (phần vườn mẫu sẽ bỏ). Làm sao với phần tự ghi đó?` : 'Tài khoản này đã có sổ vườn, máy này cũng có sổ. Làm sao với sổ trên máy này?',
      [{ label: 'Không đăng nhập' }, { label: 'Gộp sổ trên máy vào tài khoản', kind: 'pri' }, { label: 'Bỏ sổ trên máy, lấy sổ tài khoản', kind: 'danger' }]);
    if (c < 1) { await call('POST', 'auth/logout', { token: r.token }).catch(() => {}); return toast('Chưa đăng nhập. Sổ trên máy này giữ nguyên.'); }
    mode = c === 1 ? 'upload' : 'replace';
    if (mode === 'replace' && !await ask('Bỏ sổ vườn trên máy này? Nếu chưa sao lưu thì không lấy lại được.', 'Bỏ, lấy sổ tài khoản')) { await call('POST', 'auth/logout', { token: r.token }).catch(() => {}); closeSheet(); return toast('Chưa đăng nhập. Sổ trên máy này giữ nguyên.'); }
  }
  if (sample) { await dropSample(mode === 'upload' ? own : null); if (!mine) mode = 'replace'; }
  try { localStorage.removeItem(cloud.OUT_KEY); } catch { /* bỏ qua */ }
  closeSheet();
  toast(mode === 'upload' && mine ? 'Đang đưa sổ vườn lên tài khoản…' : 'Đang lấy sổ vườn của tài khoản…');
  const ok = await cloud.begin(r.token, u, mode);
  const kept = sample && mode === 'upload' && ownText ? ` Đã bỏ vườn mẫu, giữ ${ownText} bạn tự ghi.` : sample ? ' Đã bỏ vườn mẫu.' : '';
  toast((ok ? 'Đã đăng nhập và đồng bộ.' : 'Đã đăng nhập. Sẽ đồng bộ khi có mạng.') + kept);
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
      onClosed(() => res(false));
    });
  });
}

// Thẻ Tài khoản trong Cài đặt: chỉ hiện khi app chạy cùng máy chủ Nongdan.
// Đã đăng nhập: đầu thẻ là người dùng và giờ đồng bộ, một nút chính, danh sách việc, đăng xuất và xoá để riêng ở cuối.
export function accountCard() {
  const st = cloud.getStatus();
  if (!st.server && !st.loggedIn) return '';
  const u = st.user || {};
  const row = (k, ic, label) => `<li><button type="button" class="acc-row" data-accman="${k}">${icon(ic)}<span>${label}</span>${icon('right', 'chev')}</button></li>`;
  return st.loggedIn
    ? `<article class="card acc-card">
      <h2>Tài khoản</h2>
      ${accHead(u, esc(st.pending ? `Còn ${st.pending} thay đổi chưa gửi lên.` : `Đồng bộ gần nhất: ${when(st.lastSync)}.`))}
      <button class="btn pri wide" data-acc>Đồng bộ ngay</button>
      <ul class="acc-list">
        ${row('pass', 'key', 'Đổi mật khẩu')}
        ${row('name', 'phone', `Tên máy này: ${esc(myLabel() || 'chưa đặt')}`)}
        ${row('sessions', 'phone', 'Máy đang đăng nhập')}
        ${row('export', 'download', 'Tải dữ liệu tài khoản')}
        ${row('photos', 'image', 'Tải ảnh (.zip)')}
        ${row('code', 'key', 'Mã khôi phục mới')}
      </ul>
      ${codeUnsaved() ? '<p class="note warn-text">Lúc tạo tài khoản chưa bấm "Đã cất mã". Chưa chép mã khôi phục thì bấm Mã khôi phục mới để lấy mã khác.</p>' : ''}
      <div class="acc-foot"><button class="btn sm" data-accout>Đăng xuất</button><button class="btn sm danger" data-accman="delete">Xoá tài khoản</button></div>
    </article>`
    : `<article class="card acc-card">
      <h2>Tài khoản</h2>
      <p class="small">Đăng nhập để mở sổ vườn trên nhiều máy, đổi điện thoại không mất sổ, ảnh cũng được lưu.</p>
      <button class="btn pri wide" data-acc>Đăng nhập</button>
      <p class="auth-alt small">Chưa có tài khoản? <button type="button" class="link" data-accnew>Tạo tài khoản</button></p>
    </article>`;
}

// Mở thẳng hộp Tạo tài khoản (nút trong Cài đặt)
export async function openSignup() {
  if (!await info()) { toast('Chưa nối được máy chủ. Kiểm tra mạng rồi thử lại.'); return; }
  return signup();
}
