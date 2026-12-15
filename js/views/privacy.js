// Dữ liệu của bạn: dữ liệu nằm ở đâu, khi nào rời máy, cách xoá. Nội dung khớp mục cùng tên trong README.
import { S } from '../store.js';
import { esc } from '../util.js';

export const title = 'Dữ liệu của bạn';
const ISSUES = 'https://github.com/joshungpv/Nongdan/issues';

const on = (yes, text) => `<span class="badge${yes ? '' : ' muted'}">${esc(text)}</span>`;

export function render(root) {
  const s = S.settings, t = s.team;
  root.innerHTML = `
  <div class="head"><h1>Dữ liệu của bạn</h1></div>
  <div class="grid">
    <article class="card">
      <h2>Dữ liệu nằm trên máy này</h2>
      <p>Mọi thứ bạn ghi (ca làm, kho, tiền công, nợ, thu hoạch, ảnh) nằm trong trình duyệt của máy này. Nongdan không có máy chủ riêng. Người làm app không nhận và không xem được sổ vườn của bạn.</p>
      <p class="small">Dữ liệu chỉ rời máy khi bạn bấm một trong các nút ở dưới. Hỏi hay góp ý về dữ liệu: <a href="${ISSUES}" target="_blank" rel="noopener noreferrer">trang góp ý của Nongdan trên GitHub</a>.</p>
    </article>
    <article class="card">
      <h2>Trên máy này đang bật</h2>
      <ul class="list">
        <li><div class="main"><b>Đồng bộ Google Sheets</b></div>${on(!!s.sheetUrl, s.sheetUrl ? 'Đang nối' : 'Chưa nối')}</li>
        <li><div class="main"><b>Nhóm</b>${t ? `<span class="small muted">Tên trong nhóm: ${esc(t.alias || '')}</span>` : ''}</div>${on(!!t, t ? 'Đang trong nhóm' : 'Chưa vào nhóm')}</li>
        <li><div class="main"><b>Vị trí vườn cho thời tiết</b>${s.lat != null ? `<span class="small muted">${esc(s.place || 'Vị trí đã chọn')}, làm tròn khoảng 1 km</span>` : ''}</div>${on(s.lat != null, s.lat != null ? 'Đang lưu' : 'Chưa lưu')}</li>
      </ul>
    </article>
  </div>
  <article class="card" style="margin-top:14px">
    <h2>Khi nào dữ liệu rời máy</h2>
    <ul class="plain">
      <li><b>Đồng bộ Google Sheets:</b> cả sổ vườn, kể cả tên, số điện thoại người làm, đại lý, lên Google Sheet của chính bạn, trên máy chủ của Google ở nước ngoài. Để Sheet ở chế độ chia sẻ "Hạn chế". Ảnh không đi theo.</li>
      <li><b>Nhóm:</b> chỉ những dòng bạn xem trước và chọn gửi (giá vật tư, chi phí theo cây, báo sâu bệnh), kèm tên hiển thị và thôn, xã. Số liệu nằm trong Google Sheet của trưởng nhóm. Trưởng nhóm thấy từng dòng, các nhà khác chỉ thấy số gộp. Vào nhóm cần bạn đánh dấu ô Tôi đồng ý.</li>
      <li><b>Thời tiết:</b> vị trí vườn, đã làm tròn còn khoảng 1 km, gửi cho Open-Meteo (máy chủ ở châu Âu) mỗi lần tải thời tiết. Khi tìm theo tên xã, chữ bạn gõ cũng gửi cho Open-Meteo.</li>
      <li><b>Hỏi Google, Claude, Gemini, đăng Facebook, Zalo:</b> app chỉ chép câu hỏi vào máy. Chỉ những gì bạn tự dán hoặc tự đăng mới đi tới đó. Đọc lại trước khi gửi.</li>
      <li><b>Báo lỗi:</b> nhật ký lỗi đã che đường dẫn, mã và dãy số dài. Bạn xem trước, rồi tự gửi qua Zalo cho người bạn chọn.</li>
      <li><b>Xuất Excel, sao lưu ra file:</b> file nằm trên máy, có tên, số điện thoại, nợ. Chỉ gửi cho người bạn tin.</li>
      <li><b>Mỗi lần mở app:</b> như mọi trang web, GitHub (nơi để app) và Google Fonts (phông chữ) nhận địa chỉ mạng (IP) của máy. App không đếm lượt, không quảng cáo, không dùng cookie theo dõi.</li>
    </ul>
  </article>
  <article class="card" style="margin-top:14px">
    <h2>Cách xoá</h2>
    <ul class="plain">
      <li><b>Xoá vị trí vườn:</b> mục <a href="#thoi-tiet">Thời tiết</a>, nút Xoá vị trí.</li>
      <li><b>Rời nhóm:</b> mục <a href="#nhom">Nhóm</a>, nút Rời nhóm. Các dòng nhà bạn bị xoá khỏi bảng tính nhóm.</li>
      <li><b>Xoá toàn bộ dữ liệu trên máy:</b> mục <a href="#cai-dat">Cài đặt</a>. Không lấy lại được nếu chưa sao lưu.</li>
      <li><b>Xoá bản trên Google:</b> mở Google Drive của bạn và xoá bảng tính Nongdan.</li>
    </ul>
  </article>
  <article class="card" style="margin-top:14px">
    <h2>Bạn đang ghi thông tin của người khác</h2>
    <p class="small">Sổ vườn có tên, số điện thoại của người làm thuê, đại lý, người mua. Chỉ ghi khi cần cho việc trả công, trả nợ. Không gửi file sổ vườn hay chia sẻ Google Sheet cho người lạ.</p>
  </article>`;
}
