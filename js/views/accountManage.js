// Quản lý tài khoản Nongdan (bản 2.0.0) trong Cài đặt: đổi mật khẩu, các máy đang đăng nhập,
// tải dữ liệu và ảnh của tài khoản, xoá tài khoản (Nghị định 356/2025: lấy được và xoá được dữ liệu của mình).
import { esc } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { call, info, myLabel, setMyLabel } from '../cloudApi.js';
import * as cloud from '../cloud.js';
import { showCode } from './account.js';

const when = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
const pw = (id, label, auto) => `<label><span>${label}</span><input id="${id}" type="password" autocomplete="${auto}"></label>`;
const day = () => new Date().toISOString().slice(0, 10);

function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Bấm nút trên sheet: khoá nút trong lúc chờ máy chủ, lỗi thì báo bằng toast
async function busy(btn, fn) {
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  try { await fn(); } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}

export function openManage(what) {
  if (!cloud.loggedIn()) return toast('Chưa đăng nhập tài khoản');
  return ({ pass: password, name: deviceLabel, sessions, export: exportData, photos: exportPhotos, delete: remove, code: newCode })[what]?.();
}

function password() {
  const b = sheet('Đổi mật khẩu', `
    ${pw('am-old', 'Mật khẩu đang dùng', 'current-password')}
    ${pw('am-new', 'Mật khẩu mới (ít nhất 8 ký tự)', 'new-password')}
    <p class="note">Đổi xong, các máy khác đang đăng nhập tài khoản này sẽ phải đăng nhập lại.</p>
    <div class="row"><button class="btn pri" data-go>Đổi mật khẩu</button></div>`);
  b.onclick = e => busy(e.target.closest('[data-go]'), async () => {
    await call('POST', 'auth/password', { token: cloud.token(), body: { password: b.querySelector('#am-old').value, newPassword: b.querySelector('#am-new').value } });
    closeSheet();
    toast('Đã đổi mật khẩu. Các máy khác đã được đăng xuất.');
  });
}

// Lấy mã khôi phục mới (lỡ chưa chép, hay làm mất mã cũ). Mã cũ hết dùng được.
function newCode() {
  const b = sheet('Mã khôi phục mới', `
    <p class="small">Mã khôi phục dùng khi quên mật khẩu. Lấy mã mới thì mã cũ hết dùng được.</p>
    ${pw('am-pass', 'Mật khẩu đang dùng', 'current-password')}
    <div class="row"><button class="btn pri" data-go>Lấy mã mới</button></div>`);
  b.onclick = e => busy(e.target.closest('[data-go]'), async () => {
    const r = await call('POST', 'auth/recovery-code', { token: cloud.token(), body: { password: b.querySelector('#am-pass').value } });
    localStorage.setItem('nongdan-codeUnsaved', '1');
    await showCode(r.recoveryCode, 'Mã khôi phục mới');
    document.dispatchEvent(new Event('rerender'));
  });
}

// Tên máy này: mỗi người một máy, dùng chung tài khoản thì biết ai ghi ca nào, máy nào đang đăng nhập
function deviceLabel() {
  const b = sheet('Tên máy này', `
    <p class="small">Nhiều người dùng chung một tài khoản thì đặt tên cho từng máy. Ca làm, thu hoạch, bán, trả công ghi ở máy này sẽ kèm tên máy, danh sách Máy đang đăng nhập cũng hiện tên này. Tên chỉ đặt cho máy này, máy khác tự đặt tên của nó.</p>
    <label><span>Tên máy</span><input id="dv-name" maxlength="30" value="${esc(myLabel())}" placeholder="VD: Máy anh Lộc"></label>
    <div class="sh-foot"><button class="btn pri" data-dvsave>Lưu</button></div>`);
  b.onclick = e => busy(e.target.closest('[data-dvsave]'), async () => {
    const v = setMyLabel(b.querySelector('#dv-name').value);
    await call('GET', 'auth/sessions', { token: cloud.token() }).catch(() => {}); // máy chủ nhận tên mới qua tiêu đề máy
    closeSheet(); toast(v ? `Đã đặt tên máy: ${v}` : 'Đã bỏ tên máy');
    document.dispatchEvent(new Event('rerender'));
  });
}

async function sessions() {
  const r = await call('GET', 'auth/sessions', { token: cloud.token() }).catch(e => { toast(e.message); return null; });
  if (!r) return;
  const b = sheet('Máy đang đăng nhập', `
    <p class="small">Thấy máy lạ hay máy đã bán, đã mất, hay người làm đã nghỉ thì bấm Đăng xuất máy đó, rồi đổi mật khẩu.${myLabel() ? '' : ' Nhiều máy cùng tên? Mỗi người vào Quản lý tài khoản › Tên máy này để đặt tên máy mình.'}</p>
    <ul class="list">${r.sessions.map(s => `<li><div class="main"><b>${esc(s.device || 'Máy không rõ tên')}</b>
      <span class="small muted">Dùng gần nhất ${esc(when(s.lastUsedAt))} · đăng nhập ${esc(when(s.createdAt))}</span></div>
      ${s.current ? '<span class="badge">Máy này</span>' : `<button class="btn sm" data-sid="${esc(s.id)}">Đăng xuất máy đó</button>`}</li>`).join('')}</ul>`);
  b.onclick = e => {
    const btn = e.target.closest('[data-sid]');
    busy(btn, async () => {
      await call('DELETE', `auth/sessions/${encodeURIComponent(btn.dataset.sid)}`, { token: cloud.token() });
      toast('Đã đăng xuất máy đó');
      await sessions();
    });
  };
}

async function exportData() {
  toast('Đang tải dữ liệu của tài khoản…');
  try {
    saveBlob(await call('GET', 'account/export', { token: cloud.token(), blob: true, timeout: 120000 }), `nongdan-tai-khoan-${day()}.json`);
    toast('Đã tải file. Mở lại được bằng Cài đặt › Mở file sao lưu.');
  } catch (e) { toast(e.message); }
}

async function exportPhotos() {
  toast('Đang gom ảnh của tài khoản, chờ một chút…');
  try {
    saveBlob(await call('GET', 'account/photos.zip', { token: cloud.token(), blob: true, timeout: 300000 }), `nongdan-anh-${day()}.zip`);
    toast('Đã tải file ảnh .zip');
  } catch (e) { toast(e.message); }
}

async function remove() {
  const i = await info() || {};
  const days = i.backupDays || 14;
  const b = sheet('Xoá tài khoản', `
    <p>Xoá ngay trên máy chủ: tài khoản, cả sổ vườn, ảnh, các máy đang đăng nhập. Không lấy lại được.</p>
    <p class="small">Bản sao lưu hằng ngày của máy chủ còn giữ bản cũ thêm tối đa ${esc(String(days))} ngày rồi tự xoá.
      Muốn giữ một bản cho mình thì bấm <button type="button" class="link" data-exp>Tải dữ liệu tài khoản</button> trước.</p>
    ${pw('am-pass', 'Mật khẩu', 'current-password')}
    <label><span>Gõ chữ XOA để xác nhận</span><input id="am-xoa" autocomplete="off" autocapitalize="characters"></label>
    <label class="check"><input type="checkbox" id="am-keep" checked> Giữ sổ vườn trên máy này (chỉ còn trên máy này)</label>
    <div class="row"><button class="btn danger" data-del>Xoá tài khoản</button></div>`);
  b.onclick = e => {
    if (e.target.closest('[data-exp]')) return exportData();
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    if (b.querySelector('#am-xoa').value.trim().toUpperCase() !== 'XOA') return toast('Gõ chữ XOA để xác nhận');
    const keep = b.querySelector('#am-keep').checked;
    busy(btn, async () => {
      if (!await ask(keep ? 'Xoá hẳn tài khoản trên máy chủ? Sổ vườn chỉ còn trên máy này.' : 'Xoá hẳn tài khoản trên máy chủ và cả sổ vườn trên máy này?', 'Xoá tài khoản')) return;
      const r = await call('POST', 'account/delete', { token: cloud.token(), body: { password: b.querySelector('#am-pass').value, confirm: 'XOA' } });
      await cloud.logout({ remote: false, wipe: !keep });
      closeSheet();
      toast(`Đã xoá tài khoản. Bản sao lưu của máy chủ tự xoá sau ${r.backupDays || days} ngày.`);
    });
  };
}
