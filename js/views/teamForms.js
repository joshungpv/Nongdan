// Các tấm của màn Nhóm: vào nhóm, lập nhóm, mời, gửi số liệu (xem trước), báo sâu bệnh
import { S, CROPS, cropName } from '../store.js';
import { esc, money } from '../util.js';
import { sheet, closeSheet, toast, chip } from '../ui.js';
import { team, parseInvite, inviteText, joinTeam, buildPrices, buildCosts, buildAlert, sendParts, sendAlert, myCrops, hasConsent, giveConsent, PROBLEMS, LEVELS } from '../team.js';
import { leaks } from '../groups.js';

const SCRIPT = 'https://github.com/joshungpv/Nongdan/blob/main/apps-script/Nhom.gs';

// Lời đồng ý: nói rõ để làm gì, ai thấy gì, nằm ở đâu, rút lại thế nào. Ô "Tôi đồng ý" không đánh sẵn.
export const consentBox = (lead = 'Trước khi gửi số liệu cho nhóm, đọc kỹ:') => `<div class="consent" style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0">
    <p class="small"><b>${esc(lead)}</b></p>
    <ul class="plain small">
      <li><b>Để làm gì:</b> so giá vật tư, chi phí mỗi cây và báo sâu bệnh trong nhóm.</li>
      <li><b>Gửi gì:</b> chỉ những dòng bạn xem trước và chọn gửi. Không gửi tên lô, người làm, đại lý, nợ, ghi chú hay ảnh.</li>
      <li><b>Ai thấy gì:</b> trưởng nhóm thấy từng dòng bạn gửi, kèm tên hiển thị và thôn, xã. Các nhà khác chỉ thấy số gộp từ 3 nhà trở lên; báo sâu bệnh không kèm tên nhà.</li>
      <li><b>Nằm ở đâu:</b> trong Google Sheet của trưởng nhóm, trên máy chủ của Google ở nước ngoài.</li>
      <li><b>Rút lại:</b> bấm Rời nhóm lúc nào cũng được, các dòng nhà bạn bị xoá khỏi bảng tính nhóm.</li>
    </ul>
    <label class="check"><input type="checkbox" id="tc-ok"> Tôi đồng ý gửi số liệu cho nhóm như trên</label>
    <p class="note">App và bảng tính nhóm ghi lại lúc bạn đồng ý.</p>
  </div>`;
// Nhà vào nhóm từ bản cũ chưa có lời đồng ý: hỏi ngay trong tấm gửi
const consentNeeded = () => hasConsent() ? '' : consentBox('Cần bạn đồng ý trước khi gửi:');
async function okConsent(b) {
  if (hasConsent()) return true;
  if (!b.querySelector('#tc-ok')?.checked) { toast('Đánh dấu ô Tôi đồng ý để gửi'); return false; }
  await giveConsent();
  return true;
}

async function busy(btn, fn) {
  if (btn.disabled) return;
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = 'Đang gửi…';
  try { await fn(); } finally { btn.disabled = false; btn.textContent = label; }
}

export function openJoin() {
  const b = sheet('Vào nhóm', `
    <p>Dán nguyên tin nhắn mời mà trưởng nhóm gửi qua Zalo. App tự lấy đường dẫn và mã nhóm.</p>
    <label><span>Tin nhắn mời</span><textarea id="tj-paste" rows="3" placeholder="Mời bạn vào nhóm … Đường dẫn: https://script.google.com/… Mã nhóm: …"></textarea></label>
    <details><summary class="small" style="cursor:pointer;font-weight:600">Hoặc nhập từng ô</summary>
      <label><span>Đường dẫn của nhóm</span><input id="tj-url" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url" autocomplete="off"></label>
      <label><span>Mã nhóm</span><input id="tj-code" autocomplete="off"></label>
    </details>
    <div class="g2">
      <label><span>Tên hiển thị trong nhóm</span><input id="tj-alias" value="${esc(S.settings.teamRejoin?.alias || (S.settings.gardenName === 'Vườn nhà mình' ? '' : S.settings.gardenName))}" placeholder="VD: Nhà chú Sáu"></label>
      <label><span>Thôn, xã (không bắt buộc)</span><input id="tj-area" value="${esc(S.settings.teamRejoin?.area || '')}" placeholder="VD: Thôn 3, Ea Tiêu"></label>
    </div>
    ${consentBox()}
    <p class="note">Vào nhóm chưa gửi gì cả: bạn xem trước rồi mới gửi.</p>
    <div class="sh-foot"><button class="btn pri" data-ok>Vào nhóm</button></div>`);
  const v = id => b.querySelector(id).value;
  b.querySelector('#tj-paste').oninput = () => {
    const p = parseInvite(v('#tj-paste'));
    if (p.url) b.querySelector('#tj-url').value = p.url;
    if (p.code) b.querySelector('#tj-code').value = p.code;
  };
  b.onclick = e => {
    const btn = e.target.closest('[data-ok]');
    if (!btn) return;
    const p = parseInvite(v('#tj-paste'));
    const url = v('#tj-url').trim() || p.url, code = v('#tj-code').trim() || p.code;
    if (!url || !code) return toast('Chưa thấy đường dẫn và mã nhóm');
    if (!b.querySelector('#tc-ok').checked) return toast('Đánh dấu ô Tôi đồng ý để vào nhóm');
    busy(btn, async () => {
      try {
        await joinTeam({ url, code, alias: v('#tj-alias'), area: v('#tj-area'), agree: true });
        closeSheet(); toast('Đã vào nhóm');
      } catch (err) { toast('Chưa vào được: ' + err.message); }
    });
  };
}

export function openSetup() {
  sheet('Tự lập nhóm mới', `
    <p>Người lập nhóm (trưởng nhóm) làm một lần, khoảng 10 phút, trên máy tính:</p>
    <ol class="steps">
      <li>Tạo một Google Sheet mới, đặt tên nhóm. Vào <b>Tiện ích mở rộng › Apps Script</b>.</li>
      <li>Xoá mã có sẵn, dán toàn bộ tệp <a href="${SCRIPT}" target="_blank" rel="noopener noreferrer">Nhom.gs</a>.</li>
      <li>Đổi <b>MA_NHOM</b> thành mã riêng của nhóm (ít nhất 6 ký tự) và <b>TEN_NHOM</b> thành tên nhóm. Bấm Lưu.</li>
      <li><b>Triển khai › Tuỳ chọn triển khai mới › Ứng dụng web</b>. Thực thi với tư cách: Tôi. Người có quyền truy cập: Bất kỳ ai.</li>
      <li>Chép đường dẫn kết thúc bằng <b>/exec</b>. Trong Nongdan bấm <b>Vào nhóm</b>, dán đường dẫn và mã nhóm.</li>
      <li>Bấm <b>Mời người khác</b> để gửi lời mời qua Zalo cho các nhà trong nhóm.</li>
    </ol>
    <p class="note">Bảng tính nằm trong Google Drive của trưởng nhóm. Trưởng nhóm thấy từng dòng các nhà gửi. Ai có cả đường dẫn và mã nhóm mới gửi và xem được, nên chỉ mời người trong nhóm.</p>
    <p class="note"><b>Trưởng nhóm đang giữ số liệu của các nhà.</b> Chỉ dùng cho nhóm, không chia sẻ bảng tính cho người ngoài. Trang <b>Thành viên</b> ghi lúc mỗi nhà đồng ý. Nhà nào xin xoá mà không tự bấm Rời nhóm được thì xoá các dòng có mã của nhà đó ở mọi trang. Nhóm thôi hoạt động thì xoá bảng tính.</p>`);
}

export function openInvite() {
  const t = team();
  const text = inviteText(t);
  const b = sheet('Mời người khác', `
    <p>Gửi tin này cho các nhà trong nhóm qua Zalo. Chỉ gửi cho người trong nhóm, vì ai có tin này cũng vào được.</p>
    <textarea readonly rows="7" id="ti-text">${esc(text)}</textarea>
    <div class="row"><button class="btn pri" data-share>Chia sẻ</button><button class="btn" data-copy>Chép</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-copy]')) { try { await navigator.clipboard.writeText(text); toast('Đã chép lời mời'); } catch (err) { toast('Chưa chép được, giữ ngón tay trên chữ để chép'); } }
    if (e.target.closest('[data-share]')) {
      if (navigator.share) { try { await navigator.share({ text }); } catch (err) { /* người dùng đóng */ } } else { try { await navigator.clipboard.writeText(text); toast('Đã chép lời mời, dán vào Zalo'); } catch (err) { toast('Giữ ngón tay trên chữ để chép'); } }
    }
  };
}

export function openSend() {
  if (S.settings.sample) return toast('Đang là vườn mẫu nên không gửi cho nhóm. Xoá vườn mẫu trong Cài đặt trước.');
  const gia = buildPrices(), chi = buildCosts();
  const t = team();
  const b = sheet('Gửi số liệu nhà mình', `
    <p>Xem kỹ những dòng dưới đây. Chỉ những dòng này được gửi, kèm tên <b>${esc(t.alias)}</b>${t.area ? ` và nơi ở "${esc(t.area)}"` : ''}.</p>
    <label class="check"><input type="checkbox" id="ts-gia" ${gia.length ? 'checked' : 'disabled'}> Giá vật tư đã mua trong 6 tháng (${gia.length} món)</label>
    ${gia.length ? `<div class="tbl-wrap"><table class="tbl"><tr><th>Món</th><th>Loại</th><th>Giá một đơn vị</th><th>Tháng</th></tr>${gia.map(r => `<tr><td>${esc(r.mon)}</td><td>${esc(r.loai)}</td><td>${money(r.gia)}/${esc(r.dvt)}</td><td>${esc(r.thang.split('-').reverse().join('/'))}</td></tr>`).join('')}</table></div>` : '<p class="note">Chưa có lần nhập hàng nào trong 6 tháng.</p>'}
    <label class="check"><input type="checkbox" id="ts-chi" ${chi.length ? 'checked' : 'disabled'}> Chi phí 12 tháng theo loại cây (${chi.length} loại)</label>
    ${chi.length ? `<div class="tbl-wrap"><table class="tbl"><tr><th>Cây</th><th>Số cây</th><th>Phân</th><th>Thuốc</th><th>Vật tư</th><th>Công</th><th>Khác</th><th>Tổng</th></tr>${chi.map(r => `<tr><td>${esc(r.cay)}</td><td>${r.socay}</td><td>${money(r.phan)}</td><td>${money(r.thuoc)}</td><td>${money(r.vattu)}</td><td>${money(r.cong)}</td><td>${money(r.khac)}</td><td><b>${money(r.tong)}</b></td></tr>`).join('')}</table></div>` : '<p class="note">Cần có lô ghi số cây và ca làm có chi phí trong 12 tháng.</p>'}
    <p class="note">Không gửi tên lô, tên người làm, đại lý, nợ, ghi chú hay ảnh. Gửi lại thì bảng tính nhóm thay phần cũ của nhà mình bằng phần mới.</p>
    ${consentNeeded()}
    <div class="sh-foot"><button class="btn pri" data-ok>Gửi cho nhóm</button></div>`);
  b.onclick = e => {
    const btn = e.target.closest('[data-ok]');
    if (!btn) return;
    const parts = {};
    if (b.querySelector('#ts-gia').checked) parts.gia = gia.map(({ itemId, ...r }) => r); // mã món trong máy không gửi đi
    if (b.querySelector('#ts-chi').checked) parts.chi = chi;
    if (!Object.keys(parts).length) return toast('Chọn ít nhất một phần để gửi');
    busy(btn, async () => {
      if (!await okConsent(b)) return;
      try { await sendParts(parts); closeSheet(); toast('Đã gửi cho nhóm'); } catch (err) { toast('Chưa gửi được: ' + err.message); }
    });
  };
}

export function openAlert() {
  if (S.settings.sample) return toast('Đang là vườn mẫu nên không gửi cho nhóm. Xoá vườn mẫu trong Cài đặt trước.');
  const crops = myCrops().length ? myCrops() : Object.keys(CROPS);
  const a = { crop: crops[0], problem: '', level: 'Vừa', area: team().area || '', note: '' };
  const b = sheet('Báo sâu bệnh cho nhóm', `
    <label><span>Cây</span><select id="ta-crop">${crops.map(c => `<option value="${esc(c)}">${esc(cropName(c))}</option>`).join('')}</select></label>
    <p class="small" style="font-weight:600">Thấy gì</p>
    <div class="chips" id="ta-prob">${PROBLEMS.map(p => chip('data-prob', p, p, false)).join('')}</div>
    <p class="small" style="font-weight:600">Mức độ</p>
    <div class="chips" id="ta-lvl">${LEVELS.map(l => chip('data-lvl', l, l, l === a.level)).join('')}</div>
    <label><span>Thôn, xã</span><input id="ta-area" value="${esc(a.area)}"></label>
    <label><span>Mô tả ngắn (không bắt buộc)</span><textarea id="ta-note" rows="2" placeholder="VD: rệp sáp ở gốc, khoảng 1/3 vườn"></textarea></label>
    <p class="note" id="ta-pre"></p>
    ${consentNeeded()}
    <div class="sh-foot"><button class="btn pri" data-ok>Báo cho nhóm</button></div>`);
  const pre = () => {
    a.crop = b.querySelector('#ta-crop').value; a.area = b.querySelector('#ta-area').value; a.note = b.querySelector('#ta-note').value;
    const x = buildAlert(a);
    const left = leaks(a.note);
    b.querySelector('#ta-pre').innerHTML = `Cả nhóm sẽ thấy: <b>${esc(x.vande || '…')} trên ${esc(x.cay.toLowerCase())}</b>, ${esc(x.muc.toLowerCase())}${x.khuvuc ? ', ' + esc(x.khuvuc) : ''}${x.ghichu ? `: "${esc(x.ghichu)}"` : ''}. Không kèm tên nhà (trưởng nhóm vẫn thấy). Nhóm ít nhà, hay chỉ một nhà trồng cây này, thì các nhà khác vẫn có thể đoán ra.${left.length ? ` Đã bỏ ${esc(left.join(', '))}.` : ''}`;
  };
  b.oninput = pre; b.onchange = pre; pre();
  b.onclick = e => {
    const c = e.target.closest('[data-prob],[data-lvl]');
    if (c) {
      const k = c.dataset.prob ? 'problem' : 'level';
      a[k] = c.dataset.prob || c.dataset.lvl;
      c.parentElement.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', String(x === c)));
      return pre();
    }
    const btn = e.target.closest('[data-ok]');
    if (!btn) return;
    if (!a.problem) return toast('Chọn thấy gì: sâu, rệp, bệnh…');
    busy(btn, async () => {
      if (!await okConsent(b)) return;
      try { await sendAlert(a); closeSheet(); toast('Đã báo cho cả nhóm'); } catch (err) { toast('Chưa gửi được: ' + err.message); }
    });
  };
}
