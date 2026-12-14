// Hộp Đồng bộ Google Sheets: đẩy dữ liệu lên, hoặc lấy về khi mở trên trình duyệt hay máy khác
import { S, setSettings } from '../store.js';
import { esc } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { toSheets, fromSheets, restore, syncState } from '../backup.js';

const hasData = () => S.plots.length || S.shifts.length || S.items.length;
const when = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

export function openSync(mode = 'push') {
  const s = S.settings;
  const st = syncState();
  const status = st === 'off' ? ''
    : st === 'ok' ? `<p class="sync-st ok">Đã đồng bộ lúc ${when(s.lastBackup)}. Không có gì mới.</p>`
    : `<p class="sync-st pend">${s.lastBackup ? `Có thay đổi trên máy chưa đưa lên Sheets. Lần trước: ${when(s.lastBackup)}.` : 'Chưa đồng bộ lần nào.'}</p>`;
  const restoreFirst = mode === 'restore' || !hasData();
  const fields = `
    <label><span>Đường dẫn ứng dụng web của bảng tính</span><input id="syUrl" value="${esc(s.sheetUrl)}" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url" autocomplete="off"></label>
    <label><span>Mã bí mật</span><input id="syKey" type="password" value="${esc(s.sheetKey)}" autocomplete="off"></label>`;
  const b = sheet('Đồng bộ Google Sheets', `
    ${restoreFirst
      ? '<p>Đã từng lưu dữ liệu lên Google Sheets? Dán đường dẫn và mã bí mật của bảng tính đó, rồi bấm <b>Lấy dữ liệu về máy này</b>.</p>'
      : '<p>Đưa dữ liệu lên bảng tính Google Sheets của bà con. Khi đổi điện thoại hay trình duyệt, mở Nongdan rồi bấm <b>Lấy dữ liệu về máy này</b>.</p>'}
    ${status}
    ${s.sheetUrl && !restoreFirst ? `<details><summary class="small" style="cursor:pointer;font-weight:600">Đổi bảng tính</summary>${fields}</details>` : fields}
    <div class="row">
      ${restoreFirst
        ? '<button class="btn pri" data-pull>Lấy dữ liệu về máy này</button><button class="btn" data-push>Đưa dữ liệu lên Sheets</button>'
        : '<button class="btn pri" data-push>Đưa dữ liệu lên Sheets</button><button class="btn" data-pull>Lấy dữ liệu về máy này</button>'}
    </div>
    <label class="check"><input type="checkbox" id="syAuto" ${s.autoBackup ? 'checked' : ''}> Tự đồng bộ sau mỗi lần ghi (khi có mạng)</label>
    <p class="note">Chưa có bảng tính? Xem cách cài trong <a href="#cai-dat" data-go>Cài đặt</a>, làm một lần khoảng 5 phút. Ảnh không được đồng bộ, chỉ nằm trên máy.</p>`);

  const keep = async () => {
    const url = b.querySelector('#syUrl').value.trim(), key = b.querySelector('#syKey').value;
    if (url !== s.sheetUrl || key !== s.sheetKey) await setSettings({ sheetUrl: url, sheetKey: key });
    if (!url) { toast('Dán đường dẫn ứng dụng web trước đã'); return false; }
    if (!navigator.onLine) { toast('Đang mất mạng. Có mạng rồi bấm lại.'); return false; }
    return true;
  };
  b.querySelector('#syAuto').onchange = e => setSettings({ autoBackup: e.target.checked });
  b.onclick = async e => {
    if (e.target.closest('[data-go]')) return closeSheet();
    const btn = e.target.closest('[data-push],[data-pull]');
    if (!btn || btn.disabled) return;
    if (!await keep()) return;
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Đang làm…';
    try {
      if (btn.hasAttribute('data-push')) {
        if (S.settings.sample && !await ask('Đang là vườn mẫu. Vẫn đưa dữ liệu mẫu lên Sheets? Bản trên Sheets sẽ bị thay.', 'Đưa lên', false)) return;
        await toSheets();
        closeSheet(); toast('Đã đồng bộ lên Google Sheets');
      } else {
        const o = await fromSheets();
        const msg = `Bản trên Sheets lưu lúc ${when(o.at)}. ${hasData() ? 'Dữ liệu đang có trên máy này sẽ được thay bằng bản đó.' : 'Lấy về máy này?'}`;
        if (!await ask(msg, 'Lấy về', hasData())) return;
        await restore(o, true);
        closeSheet(); toast('Đã lấy dữ liệu về máy này'); location.hash = '#hom-nay';
      }
    } catch (err) {
      toast((btn.hasAttribute('data-push') ? 'Chưa đồng bộ được: ' : 'Chưa lấy được: ') + err.message);
    } finally { btn.disabled = false; btn.textContent = label; }
  };
}
