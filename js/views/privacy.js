// Dữ liệu của bạn: dữ liệu nằm ở đâu, khi nào rời máy, cách xoá. Nội dung khớp mục cùng tên trong README.
// Viết bằng chữ thường ngày: tóm tắt ngắn ở trên, phần chi tiết gập lại để trên điện thoại không phải cuộn dài.
import { S } from '../store.js';
import { esc } from '../util.js';
import * as cloud from '../cloud.js';
import { infoNow } from '../cloudApi.js';
import { geoCount } from '../plotGeo.js';

export const title = 'Dữ liệu của bạn';
const ISSUES = 'https://github.com/joshungpv/Nongdan/issues';

const on = (yes, text) => `<span class="badge${yes ? '' : ' muted'}">${esc(text)}</span>`;
const fold = (head, body) => `<details class="more card"><summary><h2>${head}</h2></summary>${body}</details>`;

// Có máy chủ Nongdan (bản 2.0.0): ai giữ, ở đâu, giữ bao lâu. Lấy từ máy chủ (file .env của người cài).
function server() {
  const c = cloud.getStatus();
  if (!c.server && !c.loggedIn) return null;
  const i = infoNow() || {};
  return { on: c.loggedIn, u: c.user || {}, who: i.dataContact || 'người quản lý máy chủ này', where: i.dataLocation || 'chưa ghi', days: i.backupDays || 14, contact: i.dataContact };
}

export function render(root) {
  const s = S.settings, t = s.team, sv = server(), geo = geoCount();
  root.innerHTML = `
  <div class="head"><h1>Dữ liệu của bạn</h1></div>
  <article class="card">
    <h2>Nói ngắn gọn</h2>
    <ul class="plain">
      <li>Sổ vườn nằm trên điện thoại này. Người làm app không xem được.</li>
      ${sv ? `<li>${sv.on ? 'Bạn đang' : 'Nếu'} đăng nhập tài khoản${sv.on ? ', nên' : ' thì'} sổ vườn và ảnh được lưu thêm trên máy chủ Nongdan do ${esc(sv.who)} giữ. Người đó xem được dữ liệu trên máy chủ.</li>` : ''}
      <li>${sv ? 'Ngoài tài khoản, chỉ' : 'Chỉ'} khi bạn bấm Đồng bộ, Vào nhóm hoặc xem Thời tiết thì một phần sổ vườn mới được gửi đi.</li>
      <li>Bạn xoá được bất cứ lúc nào${sv ? ', kể cả xoá tài khoản' : ''}. Cách xoá ở cuối trang.</li>
    </ul>
  </article>
  <article class="card" style="margin-top:14px">
    <h2>Trên máy này đang bật</h2>
    <ul class="list">
      ${sv ? `<li><div class="main"><b>Tài khoản Nongdan</b>${sv.on ? `<span class="small muted">${esc(sv.u.phone || '')}</span>` : ''}</div>${on(sv.on, sv.on ? 'Đang đăng nhập' : 'Chưa đăng nhập')}</li>` : ''}
      <li><div class="main"><b>Đồng bộ Google Sheets</b></div>${on(!!s.sheetUrl, s.sheetUrl ? 'Đang nối' : 'Chưa nối')}</li>
      <li><div class="main"><b>Nhóm</b>${t ? `<span class="small muted">Tên trong nhóm: ${esc(t.alias || '')}</span>` : ''}</div>${on(!!t, t ? 'Đang trong nhóm' : 'Chưa vào nhóm')}</li>
      <li><div class="main"><b>Vị trí đo của lô</b><span class="small muted">Đo ở Sơ đồ trụ. Vị trí chính xác, chỉ nằm trên máy này, không sao lưu, không gửi đi đâu</span></div>${on(geo > 0, geo ? `Đã đo ${geo} lô` : 'Chưa đo')}</li>
      <li><div class="main"><b>Vị trí vườn cho thời tiết</b>${s.lat != null ? `<span class="small muted">${esc(s.place || 'Vị trí đã chọn')}, làm tròn khoảng 1 km</span>` : ''}</div>${on(s.lat != null, s.lat != null ? 'Đã lưu' : 'Chưa lưu')}</li>
    </ul>
  </article>
  <div class="stack" style="margin-top:14px">
  ${fold('Dữ liệu nằm ở đâu', `
    <p>Mọi thứ bạn ghi (ca làm, kho, tiền công, nợ, thu hoạch, ảnh) nằm trong trình duyệt của máy này. Vị trí lô đo ở Sơ đồ trụ là chỗ chính xác của vườn nên chỉ nằm trên máy này: không vào file sao lưu, Google Sheets hay tài khoản. Người làm app không nhận và không xem được sổ vườn của bạn.</p>
    ${sv ? `<p><b>Tài khoản Nongdan:</b> app này chạy trên máy chủ do ${esc(sv.who)} cài và giữ, đặt ở ${esc(sv.where)}. Khi bạn đăng nhập, máy chủ lưu số điện thoại, tên bạn nhập, mật khẩu (ở dạng không ai đọc ngược lại được), cả sổ vườn và ảnh, tên các máy đang đăng nhập, và nhật ký đăng nhập, đổi mật khẩu, đồng ý, tải dữ liệu kèm một phần địa chỉ mạng (để phát hiện người lạ dò mật khẩu). Giữ tới khi bạn xoá tài khoản. Máy chủ sao lưu mỗi ngày, bản sao lưu tự xoá sau ${esc(String(sv.days))} ngày. Bản sửa bị máy khác ghi đè được giữ 30 ngày để lấy lại.</p>` : '<p>Bản trên GitHub Pages không có máy chủ riêng.</p>'}
    <p class="small">Hỏi hay góp ý về dữ liệu: ${sv?.contact ? esc(sv.contact) : `<a href="${ISSUES}" target="_blank" rel="noopener noreferrer">trang góp ý của Nongdan trên GitHub</a>`}.</p>`)}
  ${fold('Khi nào dữ liệu được gửi đi', `
    <ul class="plain">
      ${sv ? `<li><b>Tài khoản Nongdan:</b> khi đã đăng nhập, mọi thay đổi và ảnh tự gửi lên máy chủ khi có mạng, qua kết nối HTTPS. Phần riêng của máy này (đồng bộ Google Sheets, nhóm, thời tiết đã tải) không gửi lên.</li>` : ''}
      <li><b>Đồng bộ Google Sheets:</b> cả sổ vườn, kể cả tên, số điện thoại người làm, đại lý, lên bảng tính Google Sheets của chính bạn. Bảng tính nằm trên máy chủ của Google ở nước ngoài. Khi chia sẻ bảng tính, chọn để chỉ người bạn thêm vào mới mở được, đừng để ai có đường dẫn cũng mở được. Ảnh không đi theo.</li>
      <li><b>Nhóm:</b> chỉ những dòng bạn xem trước và chọn gửi (giá vật tư, chi phí theo cây, báo sâu bệnh), kèm tên hiển thị và thôn, xã. Số liệu nằm trong bảng tính của trưởng nhóm. Trưởng nhóm thấy từng dòng, các nhà khác chỉ thấy số gộp. Vào nhóm cần bạn đánh dấu ô Tôi đồng ý.</li>
      <li><b>Thời tiết:</b> vị trí vườn, đã làm tròn còn khoảng 1 km, gửi cho trang thời tiết Open-Meteo (ở châu Âu) mỗi lần tải thời tiết. Khi tìm theo tên xã, chữ bạn gõ cũng gửi cho trang đó.</li>
      <li><b>Hỏi Google, Claude, Gemini, đăng Facebook, Zalo, gửi công thức, ghi chú cho nhà khác:</b> app chỉ chép chữ vào máy, đã bỏ tên lô, tên người, số điện thoại. Chỉ những gì bạn tự dán hoặc tự đăng mới đi tới đó. Đọc lại trước khi gửi.</li>
      <li><b>Chụp ảnh hỏi sâu bệnh:</b> ảnh và câu hỏi chỉ rời máy khi bạn bấm Gửi rồi tự chọn Claude hoặc Gemini trong bảng chia sẻ. Ảnh đã được thu nhỏ và bỏ thông tin vị trí trong ảnh. Câu hỏi có tên lô, số cây, tuổi cây, thời tiết, lần phun gần nhất: đọc lại, xoá bớt trước khi gửi nếu muốn.</li>
      <li><b>Báo lỗi:</b> app đã che bớt các dãy số và mã dài. Bạn xem trước, rồi tự gửi qua Zalo cho người bạn chọn.</li>
      <li><b>Xuất Excel, sao lưu ra file:</b> file nằm trên máy, có tên, số điện thoại, nợ. Chỉ gửi cho người bạn tin. Mở file sao lưu thì app giữ sổ cũ trên máy 30 ngày để lấy lại được nếu mở nhầm. File không mang đường dẫn và mã nhóm, nên ai cầm file cũng không vào được nhóm của bạn.</li>
      <li><b>Mỗi lần mở app:</b> như mọi trang web, nơi để app (${sv ? 'máy chủ Nongdan' : 'GitHub'}) và nơi lấy kiểu chữ (Google) biết máy bạn vừa mở trang, qua địa chỉ mạng của máy. App không đếm lượt mở, không quảng cáo, không ghi dấu để theo dõi bạn.</li>
    </ul>`)}
  ${fold('Máy dùng chung, mất máy', `
    <p class="small">Máy dùng chung với con cái, người nhà: đặt mã ở Cài đặt › Khoá app bằng mã, người khác cầm máy không xem được sổ. Mã chỉ nằm trên máy này; đây là khoá để không xem được, không phải mã hoá, người rành máy tính vẫn đọc được dữ liệu trình duyệt. Mất máy thì sổ chỉ còn ở file sao lưu hay Google Sheets của bạn, nên nhớ sao lưu.</p>`)}
  ${fold('Bạn đang ghi thông tin của người khác', `
    <p class="small">Sổ vườn có tên, số điện thoại của người làm thuê, đại lý, người mua. Chỉ ghi khi cần cho việc trả công, trả nợ. Không gửi file sổ vườn hay chia sẻ bảng tính cho người lạ.</p>`)}
  </div>
  <article class="card" style="margin-top:14px">
    <h2>Cách xoá</h2>
    <ul class="plain">
      ${sv ? `<li><b>Tải dữ liệu tài khoản, xoá tài khoản:</b> mục <a href="#cai-dat">Cài đặt</a>, thẻ Tài khoản. Xoá tài khoản là xoá ngay trên máy chủ cả sổ vườn, ảnh và các máy đang đăng nhập; bản sao lưu của máy chủ tự hết sau ${esc(String(sv.days))} ngày. Cần mật khẩu. Quên mật khẩu và mất mã khôi phục thì nhờ ${esc(sv.who)}.</li>` : ''}
      <li><b>Xoá vị trí vườn:</b> mục <a href="#thoi-tiet">Thời tiết</a>, nút Xoá vị trí.</li>
      <li><b>Xoá vị trí đo của lô:</b> mục <a href="#so-do">Sơ đồ trụ</a>, nút Đo lại vị trí rồi Xoá vị trí lô. Xoá lô cũng xoá vị trí của lô đó.</li>
      <li><b>Rời nhóm:</b> mục <a href="#nhom">Nhóm</a>, nút Rời nhóm. Các dòng nhà bạn bị xoá khỏi bảng tính nhóm.</li>
      <li><b>Xoá toàn bộ dữ liệu trên máy:</b> mục <a href="#cai-dat">Cài đặt</a>, gõ chữ XOA để xoá. Xoá cả sổ ghi, ảnh, tên vườn, vị trí, đường dẫn đồng bộ, nhóm, và sổ cũ app giữ lại khi mở file sao lưu, trên máy này. Bảng tính trên Google${sv ? ' và sổ trên tài khoản' : ''} vẫn còn. Không lấy lại được nếu chưa sao lưu.</li>
      <li><b>Xoá bản trên Google:</b> mở Google Drive của bạn và xoá bảng tính Nongdan.</li>
    </ul>
  </article>`;
}
