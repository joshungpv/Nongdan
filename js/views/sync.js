// Hộp Đồng bộ Google Sheets: cài một lần không phải sửa mã, đẩy dữ liệu lên, lấy về khi đổi máy
import { S, setSettings } from '../store.js';
import { esc } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { toSheets, fromSheets, restore, syncState, newKey, hello, appUrl } from '../backup.js';
import { cleanUrl } from '../team.js';
import { copyText } from '../ask.js';

const hasData = () => S.plots.length || S.shifts.length || S.items.length;
const when = t => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
// Các bước gửi sang máy tính (qua Zalo, email) để cài bảng tính trên màn hình lớn
export const stepsText = () => [
  'Cài đồng bộ Google Sheets cho Nongdan (làm trên máy tính, khoảng 5 phút):',
  `1. Mở ${appUrl()} trên máy tính, vào Đồng bộ, bấm "Chép mã Apps Script".`,
  '2. Mở https://sheets.new, tạo bảng tính mới. Vào Tiện ích mở rộng > Apps Script.',
  '3. Xoá hết mã có sẵn, dán mã vừa chép, bấm Lưu.',
  '4. Bấm Triển khai > Tuỳ chọn triển khai mới, chọn Ứng dụng web, Người có quyền truy cập: Bất kỳ ai. Bấm Triển khai, Cho phép truy cập, chọn tài khoản.',
  '   Google báo "Google chưa xác minh ứng dụng này" là bình thường vì đây là mã của chính bạn: bấm Nâng cao > Đi tới ... (không an toàn) > Cho phép.',
  '5. Chép đường dẫn ứng dụng web (đuôi /exec), dán vào ô trong Nongdan trên máy tính, bấm Kết nối.',
  '6. Trên điện thoại: mở bảng tính, vào tab Kết nối Nongdan, bấm link ở dòng 4.'
].join('\n');
const BAD_URL = 'Đường dẫn phải có dạng https://script.google.com/macros/s/…/exec';
const OLD_CODE = 'Bảng tính đang chạy mã Apps Script cũ. Chép mã mới, dán đè vào Apps Script rồi triển khai phiên bản mới. Hoặc nhập mã bí mật cũ ở mục Đã có bảng tính.';

// Link mở nhanh trên máy mới: …/Nongdan/#ket-noi?u=<đường dẫn /exec>&k=<mã>
export const connectLink = (url, key) => `${appUrl()}#ket-noi?u=${encodeURIComponent(url)}&k=${encodeURIComponent(key)}`;
export function parseLink(hash) {
  const m = String(hash || '').match(/^#?ket-noi\?(.*)$/);
  if (!m) return null;
  const p = new URLSearchParams(m[1]);
  const url = cleanUrl(p.get('u')), key = String(p.get('k') || '').trim();
  return url && key.length >= 6 ? { url, key } : null;
}

// Mã Apps Script nằm sẵn trong app (apps-script/Code.gs). Tải trước để lúc bấm Chép thì chép được ngay.
let code = null;
const loadCode = () => code || (code = fetch('apps-script/Code.gs').then(r => { if (!r.ok) throw new Error(); return r.text(); }).catch(() => { code = null; return ''; }));

export function openSync(mode = 'push') {
  return S.settings.sheetUrl ? connected() : setup(mode === 'restore' || !hasData());
}

// Chưa nối bảng tính: các bước cài, hoặc nối lại bảng tính đã có từ máy cũ
function setup(restoreFirst) {
  const s = S.settings;
  loadCode();
  const b = sheet('Đồng bộ Google Sheets', `
    <p>Đưa dữ liệu lên bảng tính Google Sheets của chính bà con, nằm trên máy chủ của Google. Nongdan không nhận bản nào. Đổi điện thoại hay trình duyệt thì lấy về lại được. Ảnh không được đồng bộ.</p>
    <details ${restoreFirst ? '' : 'open'} id="syNew"><summary class="small" style="cursor:pointer;font-weight:600">Cài bảng tính mới (một lần, khoảng 5 phút, không phải sửa mã)</summary>
      <p class="small" id="syPhone"><b>Đang dùng điện thoại?</b> App Google Trang tính trên điện thoại không có Apps Script. Nên làm bước này trên máy tính: <button type="button" class="btn sm" data-steps>Chép các bước gửi qua Zalo</button> rồi mở trên máy tính. Không có máy tính thì mở sheets.new bằng Chrome, bấm ⋮ chọn <b>Trang web cho máy tính</b>. Cài xong, điện thoại nối bằng link trong tab <b>Kết nối Nongdan</b>.</p>
      <ol class="small">
        <li><button type="button" class="btn sm" data-code>Chép mã Apps Script</button></li>
        <li>Mở <a href="https://sheets.new" target="_blank" rel="noopener">Google Sheets</a>, tạo bảng tính mới. Vào <b>Tiện ích mở rộng › Apps Script</b>.</li>
        <li>Xoá hết mã có sẵn, dán mã vừa chép, bấm <b>Lưu</b>.</li>
        <li>Bấm <b>Triển khai › Tuỳ chọn triển khai mới</b>, chọn <b>Ứng dụng web</b>. Người có quyền truy cập: <b>Bất kỳ ai</b>. Bấm Triển khai, bấm <b>Cho phép truy cập</b>, chọn tài khoản Google của bạn.
          <br><b>Google sẽ báo "Google chưa xác minh ứng dụng này"</b>. Đó là vì mã chạy trên bảng tính của chính bạn, chưa gửi Google duyệt, không phải lỗi. Bấm <b>Nâng cao</b>, rồi <b>Đi tới … (không an toàn)</b>, rồi <b>Cho phép</b>.</li>
        <li>Chép đường dẫn ứng dụng web (đuôi <b>/exec</b>), dán vào ô dưới rồi bấm <b>Kết nối</b>.</li>
      </ol>
    </details>
    <label><span>Đường dẫn ứng dụng web của bảng tính</span><input id="syUrl" value="${esc(s.sheetUrl)}" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url" autocomplete="off"></label>
    <details ${restoreFirst ? 'open' : ''} id="syOld"><summary class="small" style="cursor:pointer;font-weight:600">Đã có bảng tính từ máy cũ?</summary>
      <p class="small">Mở bảng tính trên máy này, vào tab <b>Kết nối Nongdan</b>, bấm link ở dòng 4 là xong. Hoặc dán đường dẫn ở trên và mã bí mật ở đây:</p>
      <label><span>Mã bí mật</span><input id="syKey" type="password" value="${esc(s.sheetKey)}" autocomplete="off"></label>
    </details>
    <div class="row"><button class="btn pri" data-connect>Kết nối</button></div>
    <p class="note">Nongdan tự tạo mã bí mật và ghi vào tab Kết nối Nongdan của bảng tính, cùng một link để mở trên máy mới.</p>`);
  b.onclick = async e => {
    if (e.target.closest('[data-steps]')) {
      toast(copyText(stepsText(), b) ? 'Đã chép các bước. Dán vào Zalo hay email gửi sang máy tính.' : 'Chưa chép được');
      return;
    }
    if (e.target.closest('[data-code]')) {
      const t = await loadCode();
      if (!t) return toast('Chưa tải được mã. Kiểm tra mạng rồi bấm lại.');
      toast(copyText(t, b) ? 'Đã chép mã. Dán vào Apps Script.' : 'Chưa chép được. Mở tệp apps-script/Code.gs trên GitHub của Nongdan để chép.');
      return;
    }
    const btn = e.target.closest('[data-connect]');
    if (!btn || btn.disabled) return;
    const url = cleanUrl(b.querySelector('#syUrl').value);
    if (!url) return toast(BAD_URL);
    const typed = b.querySelector('#syKey').value.trim();
    btn.disabled = true; btn.textContent = 'Đang kết nối…';
    try { await connect(url, typed || s.sheetKey || newKey()); }
    catch (err) {
      toast(err.message === 'Sai mã bí mật' ? OLD_CODE : 'Chưa kết nối được: ' + err.message);
      b.querySelector('#syOld').open = true;
    } finally { btn.disabled = false; btn.textContent = 'Kết nối'; }
  };
}

// Kiểm kết nối, lưu lại, rồi tuỳ bảng tính đã có bản sao lưu hay chưa mà lấy về hoặc đưa lên
export async function connect(url, key) {
  if (!navigator.onLine) throw new Error('đang mất mạng');
  const { hasBackup } = await hello(url, key);
  await setSettings({ sheetUrl: url, sheetKey: key });
  if (hasBackup) {
    closeSheet();
    const msg = hasData()
      ? 'Đã kết nối. Bảng tính này có sẵn bản sao lưu. Lấy về máy này? Dữ liệu đang có trên máy sẽ được thay bằng bản đó. Bấm Thôi nếu muốn đưa dữ liệu máy này lên thay.'
      : 'Đã kết nối. Bảng tính này có sẵn bản sao lưu. Lấy về máy này?';
    if (await ask(msg, 'Lấy về', !!hasData())) return pull();
    return openSync();
  }
  if (hasData() && !S.settings.sample) {
    await toSheets();
    closeSheet(); toast('Đã kết nối và đưa dữ liệu lên Google Sheets');
  } else { closeSheet(); toast('Đã kết nối Google Sheets'); }
}

async function pull() {
  const o = await fromSheets();
  await restore(o, true);
  closeSheet(); toast('Đã lấy dữ liệu về máy này'); location.hash = '#hom-nay';
}

// Đã nối bảng tính: đưa lên, lấy về, chép link cho máy mới
function connected() {
  const s = S.settings;
  const st = syncState();
  const status = st === 'ok' ? `<p class="sync-st ok">Đã đồng bộ lúc ${when(s.lastBackup)}. Không có gì mới.</p>`
    : `<p class="sync-st pend">${s.lastBackup ? `Có thay đổi trên máy chưa đưa lên Sheets. Lần trước: ${when(s.lastBackup)}.` : 'Chưa đồng bộ lần nào.'}</p>`;
  const b = sheet('Đồng bộ Google Sheets', `
    <p>Dữ liệu đi thẳng vào bảng tính Google Sheets của bà con. Đổi điện thoại hay trình duyệt: mở bảng tính, tab <b>Kết nối Nongdan</b>, bấm link ở đó.</p>
    ${status}
    <div class="row"><button class="btn pri" data-push>Đưa dữ liệu lên Sheets</button><button class="btn" data-pull>Lấy dữ liệu về máy này</button></div>
    <label class="check"><input type="checkbox" id="syAuto" ${s.autoBackup ? 'checked' : ''}> Tự đồng bộ sau mỗi lần ghi (khi có mạng)</label>
    <div class="row"><button class="btn sm" data-link>Chép link cho máy mới</button><button class="btn sm" data-change>Đổi bảng tính</button></div>
    <p class="note">Giữ link cho riêng mình: ai có link là đọc được dữ liệu. Ảnh không được đồng bộ, chỉ nằm trên máy.</p>`);
  b.querySelector('#syAuto').onchange = e => setSettings({ autoBackup: e.target.checked });
  b.onclick = async e => {
    if (e.target.closest('[data-link]')) {
      return toast(copyText(connectLink(s.sheetUrl, s.sheetKey), b) ? 'Đã chép link. Mở link này trên máy mới.' : 'Chưa chép được link');
    }
    if (e.target.closest('[data-change]')) {
      if (!await ask('Thôi nối với bảng tính này? Dữ liệu trên máy và trên bảng tính vẫn giữ nguyên.', 'Thôi nối', false)) return;
      await setSettings({ sheetUrl: '', sheetKey: '', lastBackup: 0, autoBackup: false });
      return setup(false);
    }
    const btn = e.target.closest('[data-push],[data-pull]');
    if (!btn || btn.disabled) return;
    if (!navigator.onLine) return toast('Đang mất mạng. Có mạng rồi bấm lại.');
    const push = btn.hasAttribute('data-push');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Đang làm…';
    try {
      if (push) {
        if (S.settings.sample && !await ask('Đang là vườn mẫu. Vẫn đưa dữ liệu mẫu lên Sheets? Bản trên Sheets sẽ bị thay.', 'Đưa lên', false)) return;
        await toSheets();
        closeSheet(); toast('Đã đồng bộ lên Google Sheets');
      } else {
        const o = await fromSheets();
        const msg = `Bản trên Sheets lưu lúc ${when(o.at)}. ${hasData() ? 'Dữ liệu đang có trên máy này sẽ được thay bằng bản đó.' : 'Lấy về máy này?'}`;
        if (!await ask(msg, 'Lấy về', !!hasData())) return;
        await restore(o, true);
        closeSheet(); toast('Đã lấy dữ liệu về máy này'); location.hash = '#hom-nay';
      }
    } catch (err) {
      toast((push ? 'Chưa đồng bộ được: ' : 'Chưa lấy được: ') + err.message);
    } finally { btn.disabled = false; btn.textContent = label; }
  };
}

// Bấm link trong tab Kết nối Nongdan: hỏi lại rồi nối, để link lạ không lặng lẽ đổi nơi gửi dữ liệu
export async function openLink(hash) {
  const p = parseLink(hash);
  if (!p) return toast('Link kết nối không đúng. Mở lại link trong tab Kết nối Nongdan của bảng tính.');
  if (p.url === S.settings.sheetUrl && p.key === S.settings.sheetKey) return openSync('restore');
  const other = S.settings.sheetUrl && S.settings.sheetUrl !== p.url;
  const msg = `Nối máy này với bảng tính Google Sheets trong link? ${other ? 'Máy này đang nối với bảng tính khác, sẽ đổi sang bảng tính này. ' : ''}Chỉ bấm Nối khi link lấy từ bảng tính của chính bà con.`;
  if (!await ask(msg, 'Nối', false)) return;
  try { await connect(p.url, p.key); }
  catch (err) { toast('Chưa kết nối được: ' + err.message); }
}
