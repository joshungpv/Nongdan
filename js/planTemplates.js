import { ymd, addDays, diffDays } from './util.js';
// Kế hoạch mẫu cả năm cho từng loại cây. Chỉ là gợi ý theo mùa ở Tây Nguyên, Đông Nam Bộ:
// bà con chép vào kế hoạch rồi sửa ngày, việc, vật tư theo vườn mình.
// m: tháng (1–12), d: ngày trong tháng
export const PLAN_TEMPLATES = {
  ca_phe: [
    { m: 1, d: 5, type: 'cat', title: 'Tỉa cành sau thu hoạch', note: 'Bỏ cành khô, cành sâu bệnh, cành vô hiệu' },
    { m: 1, d: 20, type: 'bon', title: 'Bón phân hữu cơ, vôi', note: 'Bón vôi nếu đất chua' },
    { m: 2, d: 1, type: 'tuoi', title: 'Tưới ra hoa đợt 1', note: 'Khi mầm hoa đã đủ' },
    { m: 2, d: 25, type: 'tuoi', title: 'Tưới đợt 2' },
    { m: 3, d: 20, type: 'tuoi', title: 'Tưới đợt 3' },
    { m: 4, d: 15, type: 'tuoi', title: 'Tưới đợt 4 (nếu chưa mưa)' },
    { m: 5, d: 10, type: 'bon', title: 'Bón phân đầu mùa mưa', note: 'Khi đất đủ ẩm' },
    { m: 6, d: 10, type: 'cat', title: 'Tỉa chồi vượt' },
    { m: 6, d: 25, type: 'co', title: 'Làm cỏ quanh gốc' },
    { m: 7, d: 10, type: 'bon', title: 'Bón phân giữa mùa mưa' },
    { m: 7, d: 25, type: 'phun', title: 'Kiểm tra, phun rệp sáp nếu có' },
    { m: 8, d: 20, type: 'cat', title: 'Tỉa chồi vượt lần 2' },
    { m: 9, d: 10, type: 'bon', title: 'Bón phân nuôi quả, tăng kali' },
    { m: 9, d: 25, type: 'co', title: 'Làm cỏ, dọn bồn chuẩn bị thu' },
    { m: 11, d: 1, type: 'thu', title: 'Thu hoạch đợt 1', note: 'Hái quả chín, phơi sấy ngay' },
    { m: 12, d: 1, type: 'thu', title: 'Thu hoạch đợt 2' }
  ],
  tieu: [
    { m: 1, d: 10, type: 'tuoi', title: 'Tưới giữ ẩm mùa khô' },
    { m: 2, d: 15, type: 'thu', title: 'Thu hoạch đợt 1', note: 'Gié có vài hạt chín đỏ' },
    { m: 3, d: 15, type: 'thu', title: 'Thu hoạch đợt 2' },
    { m: 4, d: 5, type: 'cat', title: 'Tỉa dây, buộc dây vào trụ' },
    { m: 4, d: 20, type: 'bon', title: 'Bón phân hữu cơ phục hồi' },
    { m: 5, d: 10, type: 'bon', title: 'Bón phân đầu mùa mưa' },
    { m: 5, d: 25, type: 'khac', title: 'Khơi rãnh thoát nước' },
    { m: 6, d: 15, type: 'phun', title: 'Phòng bệnh chết nhanh, chết chậm' },
    { m: 7, d: 10, type: 'bon', title: 'Bón phân giữa mùa mưa' },
    { m: 7, d: 25, type: 'co', title: 'Làm cỏ, tủ gốc' },
    { m: 8, d: 20, type: 'phun', title: 'Kiểm tra rệp sáp gốc, nấm' },
    { m: 9, d: 10, type: 'bon', title: 'Bón phân nuôi hạt, tăng kali' },
    { m: 10, d: 15, type: 'co', title: 'Làm cỏ cuối mùa mưa' },
    { m: 12, d: 10, type: 'tuoi', title: 'Tưới đầu mùa khô' }
  ],
  sau_rieng: [
    { m: 1, d: 10, type: 'tuoi', title: 'Tưới lại từ từ khi mầm hoa ra' },
    { m: 1, d: 25, type: 'cat', title: 'Tỉa bớt chùm hoa' },
    { m: 2, d: 20, type: 'cat', title: 'Tỉa trái lần 1' },
    { m: 3, d: 1, type: 'bon', title: 'Bón phân nuôi trái' },
    { m: 3, d: 20, type: 'cat', title: 'Tỉa trái lần 2, cột chống cành' },
    { m: 4, d: 5, type: 'phun', title: 'Phòng sâu đục trái, thối trái' },
    { m: 4, d: 15, type: 'bon', title: 'Bón phân tăng kali giai đoạn cuối' },
    { m: 5, d: 10, type: 'khac', title: 'Ngưng bón đạm, giảm tưới trước thu' },
    { m: 5, d: 25, type: 'thu', title: 'Thu hoạch', note: 'Xem tuổi trái trong Lịch trước khi cắt' },
    { m: 6, d: 15, type: 'cat', title: 'Tỉa cành sau thu hoạch' },
    { m: 6, d: 25, type: 'bon', title: 'Bón phân hữu cơ phục hồi' },
    { m: 7, d: 20, type: 'bon', title: 'Bón phân nuôi cơi đọt 1' },
    { m: 8, d: 10, type: 'phun', title: 'Phòng rầy, bọ trĩ trên đọt non' },
    { m: 9, d: 5, type: 'bon', title: 'Bón phân nuôi cơi đọt 2' },
    { m: 9, d: 25, type: 'phun', title: 'Kiểm tra xì mủ, nứt thân sau mưa' },
    { m: 10, d: 20, type: 'bon', title: 'Bón lân, kali chuẩn bị ra hoa' },
    { m: 11, d: 10, type: 'tuoi', title: 'Giảm dần rồi ngưng tưới xử lý ra hoa' },
    { m: 12, d: 10, type: 'khac', title: 'Theo dõi mầm hoa nhú' }
  ]
};

// Sầu riêng: mẫu đặt ngày thu cố định (25/5) nhưng mỗi vườn ra hoa một khác.
// Nếu Lịch đã ghi đợt hoa của lô, dời cả mẫu sao cho ngày thu trùng ngày thu dự kiến trong Lịch.
const FLOWER_ANCHOR = { sau_rieng: true };
export function templateDates(crop, year, flowers = []) {
  const base = (PLAN_TEMPLATES[crop] || []).map(x => ({ ...x, date: ymd(new Date(year, x.m - 1, x.d)) }));
  const anchor = base.find(x => x.type === 'thu');
  if (!FLOWER_ANCHOR[crop] || !anchor) return { list: base, flower: null };
  const f = flowers.map(x => ({ ...x, harvest: addDays(x.date, +x.days || 0) }))
    .filter(x => x.harvest.slice(0, 4) === String(year))
    .sort((a, b) => a.harvest.localeCompare(b.harvest))[0];
  if (!f) return { list: base, flower: null };
  const shift = diffDays(anchor.date, f.harvest);
  return { list: base.map(x => ({ ...x, date: addDays(x.date, shift) })), flower: f };
}
