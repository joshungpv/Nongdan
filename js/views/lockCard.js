// Thẻ "Khoá app bằng mã" ở Cài đặt: đặt, đổi, bỏ mã, khoá ngay
import { sheet, closeSheet, toast } from '../ui.js';
import { lockSet, lockStatus, setPin, checkPin, clearLock, pinOk, showLock, AWAY_MIN } from '../appLock.js';
import { forgotLock } from './lockForgot.js';

export const lockCard = () => `<article class="card">
  <h2>Khoá app bằng mã</h2>
  <p class="small">${lockSet() ? lockStatus() : `Máy dùng chung với con cái, người nhà? Đặt mã 4 tới 8 số: app hỏi mã khi mở và khi quay lại sau hơn ${AWAY_MIN} phút, người khác cầm máy không xem được sổ.`}</p>
  <p class="small muted">Mã chỉ nằm trên máy này, không có trong file sao lưu. Quên mã thì phải xoá sổ trên máy rồi mở lại từ file sao lưu, nên nhớ sao lưu.</p>
  <div class="row">${lockSet() ? '<button class="btn sm" data-locknow>Khoá ngay</button><button class="btn sm" data-lockset>Đổi mã</button><button class="btn sm" data-lockoff>Bỏ khoá</button>' : '<button class="btn sm" data-lockset>Đặt mã khoá</button>'}</div>
</article>`;

function openSet() {
  const had = lockSet();
  const b = sheet(had ? 'Đổi mã khoá' : 'Đặt mã khoá', `
    ${had ? '<label><span>Mã đang dùng</span><input id="lk-old" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>' : ''}
    <label><span>Mã mới (4 tới 8 số)</span><input id="lk-new" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>
    <label><span>Nhập lại mã mới</span><input id="lk-new2" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>
    <p class="note">Đây là khoá để người cầm máy không xem được sổ. Quên mã thì không ai lấy lại được: chỉ còn cách xoá sổ trên máy rồi mở lại từ file sao lưu.</p>
    <div class="sh-foot"><button class="btn pri" data-lksave>Lưu mã</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-lksave]')) return;
    const v = id => b.querySelector(id)?.value || '';
    if (had && !await checkPin(v('#lk-old'))) return toast('Mã đang dùng chưa đúng');
    if (!pinOk(v('#lk-new'))) return toast('Mã gồm 4 tới 8 chữ số');
    if (v('#lk-new') !== v('#lk-new2')) return toast('Hai lần nhập mã mới chưa khớp');
    await setPin(v('#lk-new')); closeSheet();
    toast(had ? 'Đã đổi mã khoá' : 'Đã đặt mã khoá. Lần sau mở app sẽ hỏi mã.');
    document.dispatchEvent(new Event('rerender'));
  };
}
function openOff() {
  const b = sheet('Bỏ khoá', `
    <label><span>Nhập mã đang dùng</span><input id="lk-off" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>
    <div class="sh-foot"><button class="btn danger" data-lkoff>Bỏ khoá</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-lkoff]')) return;
    if (!await checkPin(b.querySelector('#lk-off').value)) return toast('Mã chưa đúng');
    clearLock(); closeSheet(); toast('Đã bỏ khoá'); document.dispatchEvent(new Event('rerender'));
  };
}
/** Bấm trong Cài đặt: trả về true khi đã xử lý */
export function lockClick(e) {
  if (e.target.closest('[data-lockset]')) { openSet(); return true; }
  if (e.target.closest('[data-lockoff]')) { openOff(); return true; }
  if (e.target.closest('[data-locknow]')) { showLock(forgotLock); return true; }
  return false;
}
