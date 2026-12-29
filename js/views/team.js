// Màn Nhóm: số liệu gộp của cả nhóm (giá vật tư, chi phí mỗi cây, sâu bệnh), gửi số liệu nhà mình, báo sâu bệnh
import { S } from '../store.js';
import { esc, fmtDate, money, moneyShort } from '../util.js';
import { ask, toast } from '../ui.js';
import { team, fetchSummary, leaveTeam, buildPrices, buildCosts } from '../team.js';
import { openJoin, openSetup, openSend, openAlert, openInvite } from './teamForms.js';
import { matchCard, openMatch } from './teamMatch.js';

export const title = 'Nhóm';
let tried = false;
const when = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const cmp = (mine, mid) => {
  if (!mine || !mid) return '';
  const d = Math.round((mine - mid) / mid * 100);
  if (Math.abs(d) < 5) return '<span class="badge">Nhà mình ngang giá giữa</span>';
  return d > 0 ? `<span class="badge warn">Nhà mình cao hơn ${d}%</span>` : `<span class="badge">Nhà mình thấp hơn ${-d}%</span>`;
};

// Sổ mở từ file sao lưu hay Google Sheets từng ở nhóm: nhắc dán lại lời mời (file không mang mã nhóm)
function rejoinNote() {
  const r = S.settings.teamRejoin;
  if (!r) return '';
  return `<p class="banner">Sổ này từng ở nhóm${r.groupName ? ` "${esc(r.groupName)}"` : ''} với tên "${esc(r.alias || 'nhà mình')}". File sao lưu không mang mã nhóm, nên muốn vào lại thì bấm <b>Vào nhóm</b> và dán lời mời của trưởng nhóm (tìm lại trong Zalo). Số liệu cũ của nhà mình trong nhóm được giữ, không tính thành nhà mới.</p>`;
}

function intro() {
  return `
  <div class="head"><h1>Nhóm</h1></div>
  <div class="grid">
    <article class="card">
      <h3>Cùng nhóm biết nhiều hơn một nhà</h3>
      <p>Các nhà trong tổ hợp tác, hợp tác xã hay cùng xã gửi số liệu lên một bảng tính chung của trưởng nhóm. Cả nhóm thấy:</p>
      <ul class="plain">
        <li><b>Giá vật tư:</b> mỗi món phân thuốc các nhà mua thấp nhất, giữa và cao nhất bao nhiêu.</li>
        <li><b>Chi phí mỗi cây:</b> nhà mình tốn hơn hay ít hơn mức chung của nhóm.</li>
        <li><b>Sâu bệnh:</b> nhà nào báo thì cả nhóm biết sớm.</li>
      </ul>
      ${rejoinNote()}
      <p class="note">Vào nhóm cần bạn đánh dấu ô Tôi đồng ý, sau khi đọc số liệu đi đâu và ai thấy. Mỗi nhà xem trước và tự chọn phần gửi. Không gửi tên lô, tên người làm, đại lý, nợ, ghi chú hay ảnh. Các nhà khác chỉ thấy số gộp, và một món phải có ít nhất 3 nhà mới hiện giá.</p>
      <div class="row"><button class="btn pri" data-join>Vào nhóm</button><button class="btn" data-setup>Tự lập nhóm mới</button></div>
    </article>
  </div>`;
}

function prices(sm) {
  const mine = Object.fromEntries(buildPrices().map(r => [r.mon.toLowerCase() + '|' + r.dvt.toLowerCase(), r.gia]));
  const rows = sm.gia || [];
  return `<article class="card"><h3>Giá vật tư trong nhóm</h3>
    ${rows.length ? `<ul class="list">${rows.map(g => `<li><div class="main"><b>${esc(g.mon)}</b><span class="small muted">${esc(g.loai)} · ${g.soNha} nhà · tháng ${esc(String(g.thang).split('-').reverse().join('/'))}</span>${cmp(mine[String(g.mon).toLowerCase() + '|' + String(g.dvt).toLowerCase()], g.giua)}</div><span class="end"><b>${money(g.giua)}</b>/${esc(g.dvt)}<br><span class="small muted">${moneyShort(g.thap)} – ${moneyShort(g.cao)}</span></span></li>`).join('')}</ul>`
      : '<p class="muted">Chưa có món nào đủ số nhà để hiện giá.</p>'}
    ${sm.anGia ? `<p class="note">Còn ${sm.anGia} món chưa đủ ${sm.itNhat} nhà mua nên chưa hiện giá. Cùng một món mà các nhà ghi khác tên hay khác đơn vị (VD "Phân NPK 16-16-8" theo bao và "NPK 16-16-8" theo kg) thì nhóm không gộp được.</p>` : ''}
    <p class="note">Giá giữa là giá đứng giữa khi xếp các nhà từ rẻ tới đắt, mỗi nhà lấy lần mua gần nhất trong 6 tháng.</p>
  </article>`;
}

// Số nhỏ hơn 1.000 đ ghi đủ "801 đ" (trước đây ghi "thuốc 801", thiếu đơn vị)
const short = v => Math.abs(+v || 0) >= 1000 ? moneyShort(v) : money(v);
function costsCard(sm) {
  const mine = Object.fromEntries(buildCosts().map(r => [r.cay, r.tong / r.socay]));
  const rows = sm.chi || [];
  return `<article class="card"><h3>Chi phí mỗi cây trong 12 tháng</h3>
    ${rows.length ? `<ul class="list">${rows.map(c => `<li><div class="main"><b>${esc(c.cay)}</b><span class="small muted">${c.soNha} nhà · phân ${short(c.phan)} · thuốc ${short(c.thuoc)} · công ${short(c.cong)} · vật tư và khác ${short(c.vattu + c.khac)}</span>${cmp(mine[c.cay], c.tong)}</div><span class="end"><b>${money(c.tong)}</b>/cây<br><span class="small muted">${moneyShort(c.thap)} – ${moneyShort(c.cao)}</span></span></li>`).join('')}</ul>`
      : '<p class="muted">Chưa có loại cây nào đủ số nhà để so.</p>'}
    ${sm.anChi ? `<p class="note">Còn ${sm.anChi} loại cây chưa đủ ${sm.itNhat} nhà gửi nên chưa hiện.</p>` : ''}
  </article>`;
}

function pests(sm) {
  const rows = sm.sau || [];
  return `<article class="card"><h3>Sâu bệnh 30 ngày qua</h3>
    ${rows.length ? `<ul class="list">${rows.map(a => `<li><div class="main"><b>${esc(a.vande)}${a.cay ? ' trên ' + esc(a.cay.toLowerCase()) : ''}</b><span class="small muted">${esc(fmtDate(a.ngay))}${a.khuvuc ? ' · ' + esc(a.khuvuc) : ''}</span>${a.ghichu ? `<span class="small">${esc(a.ghichu)}</span>` : ''}</div>${a.muc ? `<span class="badge ${a.muc === 'Nặng' ? 'low' : a.muc === 'Vừa' ? 'warn' : ''}">${esc(a.muc)}</span>` : ''}</li>`).join('')}</ul>`
      : '<p class="muted">Chưa nhà nào báo.</p>'}
    <button class="btn" data-alert>Báo sâu bệnh</button>
  </article>`;
}

function joined(t) {
  const sm = t.summary || {};
  const areas = Object.entries(sm.khuvuc || {}).map(([k, n]) => `${esc(k)} (${n})`).join(', ');
  return `
  <div class="head"><h1>${esc(sm.ten || t.groupName || 'Nhóm')}</h1><button class="btn" data-invite>Mời người khác</button><button class="btn pri" data-send>Gửi số liệu nhà mình</button></div>
  <p class="muted" style="margin-bottom:14px">${sm.soNha != null ? `${sm.soNha} nhà` : 'Chưa tải số liệu nhóm'}${areas ? ' · ' + areas : ''}${t.summaryAt ? ` · cập nhật ${when(t.summaryAt)}` : ''}
    · <button class="link" data-refresh>Tải lại</button></p>
  ${t.lastSent ? '' : '<p class="empty" style="margin-bottom:14px">Nhà mình chưa gửi số liệu. Bấm <b>Gửi số liệu nhà mình</b> để góp vào giá và chi phí chung.</p>'}
  <div class="grid">${pests(sm)}${prices(sm)}${matchCard(sm)}${costsCard(sm)}</div>
  <p class="note" style="margin-top:14px">Bạn ở trong nhóm với tên <b>${esc(t.alias)}</b>${t.lastSent ? `, lần gửi gần nhất ${when(t.lastSent)}` : ''}. Trưởng nhóm thấy từng dòng bạn gửi kèm tên này, các nhà khác chỉ thấy số gộp. Số liệu nằm trong Google Sheet của trưởng nhóm, trên máy chủ của Google ở nước ngoài.${t.consentAt ? ` Bạn đồng ý gửi số liệu lúc ${when(t.consentAt)}.` : ''}
    Muốn rút lại thì <button class="link" data-leave>Rời nhóm</button>, các dòng nhà bạn bị xoá khỏi bảng tính nhóm.</p>`;
}

export function render(root) {
  const t = team();
  root.innerHTML = t ? joined(t) : intro();
  root.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-join')) return openJoin();
    if (b.hasAttribute('data-setup')) return openSetup();
    if (b.hasAttribute('data-invite')) return openInvite();
    if (b.hasAttribute('data-send')) return openSend();
    if (b.hasAttribute('data-alert')) return openAlert();
    if (b.dataset.tmatch) return openMatch(team()?.summary, b.dataset.tmatch);
    if (b.hasAttribute('data-refresh')) {
      b.disabled = true; b.textContent = 'Đang tải…';
      try { await fetchSummary(); toast('Đã tải số liệu nhóm'); } catch (err) { toast('Chưa tải được: ' + err.message); render(root); }
      return;
    }
    if (b.hasAttribute('data-leave')) {
      if (!await ask('Rời nhóm? Các dòng nhà mình đã gửi sẽ bị xoá khỏi bảng tính của nhóm.', 'Rời nhóm')) return;
      try { await leaveTeam(); toast('Đã rời nhóm, số liệu nhà mình đã xoá khỏi bảng tính nhóm'); } catch (err) {
        if (await ask(`Chưa xoá được trên bảng tính nhóm (${err.message}). Vẫn rời nhóm trên máy này? Khi đó cần nhờ trưởng nhóm xoá tay.`, 'Vẫn rời')) { await leaveTeam(true); toast('Đã rời nhóm trên máy này'); }
      }
    }
  };
  if (t && !t.summaryAt && navigator.onLine && !tried) {
    tried = true;
    fetchSummary().catch(() => {});
  }
}
