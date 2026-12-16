// Dữ liệu của bạn: dữ liệu nằm ở đâu, khi nào rời máy, cách xoá. Nội dung khớp mục cùng tên trong README.
// Viết bằng chữ thường ngày: tóm tắt ngắn ở trên, phần chi tiết gập lại để trên điện thoại không phải cuộn dài.
import { S } from '../store.js';
import { esc } from '../util.js';

export const title = 'Dữ liệu của bạn';
const ISSUES = 'https://github.com/joshungpv/Nongdan/issues';

const on = (yes, text) => `<span class="badge${yes ? '' : ' muted'}">${esc(text)}</span>`;
const fold = (head, body) => `<details class="more card"><summary><h2>${head}</h2></summary>${body}</details>`;

export function render(root) {
  const s = S.settings, t = s.team;
  root.innerHTML = `
  <div class="head"><h1>Dữ liệu của bạn</h1></div>
  <article class="card">
    <h2>Nói ngắn gọn</h2>
    <ul class="plain">
      <li>Sổ vườn nằm trên điện thoại này. Người làm app không xem được.</li>
      <li>Chỉ khi bạn bấm Đồng bộ, Vào nhóm hoặc xem Thời tiết thì một phần sổ vườn mới được gửi đi.</li>
      <li>Bạn xoá được bất cứ lúc nào. Cách xoá ở cuối trang.</li>
    </ul>
  </article>
  <article class="card" style="margin-top:14px">
    <h2>Trên máy này đang bật</h2>
    <ul class="list">
      <li><div class="main"><b>Đồng bộ Google Sheets</b></div>${on(!!s.sheetUrl, s.sheetUrl ? 'Đang nối' : 'Chưa nối')}</li>
      <li><div class="main"><b>Nhóm</b>${t ? `<span class="small muted">Tên trong nhóm: ${esc(t.alias || '')}</span>` : ''}</div>${on(!!t, t ? 'Đang trong nhóm' : 'Chưa vào nhóm')}</li>
      <li><div class="main"><b>Vị trí vườn cho thời tiết</b>${s.lat != null ? `<span class="small muted">${esc(s.place || 'Vị trí đã chọn')}, làm tròn khoảng 1 km</span>` : ''}</div>${on(s.lat != null, s.lat != null ? 'Đã lưu' : 'Chưa lưu')}</li>
    </ul>
  </article>
  <div class="stack" style="margin-top:14px">
  ${fold('Dữ liệu nằm ở đâu', `
    <p>Mọi thứ bạn ghi (ca làm, kho, tiền công, nợ, thu hoạch, ảnh) nằm trong trình duyệt của máy này. Nongdan không có máy chủ riêng. Người làm app không nhận và không xem được sổ vườn của bạn.</p>
    <p class="small">Hỏi hay góp ý về dữ liệu: <a href="${ISSUES}" target="_blank" rel="noopener noreferrer">trang góp ý của Nongdan trên GitHub</a>.</p>`)}
  ${fold('Khi nào dữ liệu được gửi đi', `
    <ul class="plain">
      <li><b>Đồng bộ Google Sheets:</b> cả sổ vườn, kể cả tên, số điện thoại người làm, đại lý, lên bảng tính Google Sheets của chính bạn. Bảng tính nằm trên máy chủ của Google ở nước ngoài. Khi chia sẻ bảng tính, chọn để chỉ người bạn thêm vào mới mở được, đừng để ai có đường dẫn cũng mở được. Ảnh không đi theo.</li>
      <li><b>Nhóm:</b> chỉ những dòng bạn xem trước và chọn gửi (giá vật tư, chi phí theo cây, báo sâu bệnh), kèm tên hiển thị và thôn, xã. Số liệu nằm trong bảng tính của trưởng nhóm. Trưởng nhóm thấy từng dòng, các nhà khác chỉ thấy số gộp. Vào nhóm cần bạn đánh dấu ô Tôi đồng ý.</li>
      <li><b>Thời tiết:</b> vị trí vườn, đã làm tròn còn khoảng 1 km, gửi cho trang thời tiết Open-Meteo (ở châu Âu) mỗi lần tải thời tiết. Khi tìm theo tên xã, chữ bạn gõ cũng gửi cho trang đó.</li>
      <li><b>Hỏi Google, Claude, Gemini, đăng Facebook, Zalo:</b> app chỉ chép câu hỏi vào máy. Chỉ những gì bạn tự dán hoặc tự đăng mới đi tới đó. Đọc lại trước khi gửi.</li>
      <li><b>Chụp ảnh hỏi sâu bệnh:</b> ảnh và câu hỏi chỉ rời máy khi bạn bấm Gửi rồi tự chọn Claude hoặc Gemini trong bảng chia sẻ. Ảnh đã được thu nhỏ và bỏ thông tin vị trí trong ảnh. Câu hỏi có tên lô, số cây, tuổi cây, thời tiết, lần phun gần nhất: đọc lại, xoá bớt trước khi gửi nếu muốn.</li>
      <li><b>Báo lỗi:</b> app đã che bớt các dãy số và mã dài. Bạn xem trước, rồi tự gửi qua Zalo cho người bạn chọn.</li>
      <li><b>Xuất Excel, sao lưu ra file:</b> file nằm trên máy, có tên, số điện thoại, nợ. Chỉ gửi cho người bạn tin.</li>
      <li><b>Mỗi lần mở app:</b> như mọi trang web, nơi để app (GitHub) và nơi lấy kiểu chữ (Google) biết máy bạn vừa mở trang, qua địa chỉ mạng của máy. App không đếm lượt mở, không quảng cáo, không ghi dấu để theo dõi bạn.</li>
    </ul>`)}
  ${fold('Bạn đang ghi thông tin của người khác', `
    <p class="small">Sổ vườn có tên, số điện thoại của người làm thuê, đại lý, người mua. Chỉ ghi khi cần cho việc trả công, trả nợ. Không gửi file sổ vườn hay chia sẻ bảng tính cho người lạ.</p>`)}
  </div>
  <article class="card" style="margin-top:14px">
    <h2>Cách xoá</h2>
    <ul class="plain">
      <li><b>Xoá vị trí vườn:</b> mục <a href="#thoi-tiet">Thời tiết</a>, nút Xoá vị trí.</li>
      <li><b>Rời nhóm:</b> mục <a href="#nhom">Nhóm</a>, nút Rời nhóm. Các dòng nhà bạn bị xoá khỏi bảng tính nhóm.</li>
      <li><b>Xoá toàn bộ dữ liệu trên máy:</b> mục <a href="#cai-dat">Cài đặt</a>. Xoá cả sổ ghi, ảnh, tên vườn, vị trí, đường dẫn đồng bộ và nhóm trên máy này. Bảng tính trên Google vẫn còn. Không lấy lại được nếu chưa sao lưu.</li>
      <li><b>Xoá bản trên Google:</b> mở Google Drive của bạn và xoá bảng tính Nongdan.</li>
    </ul>
  </article>`;
}
