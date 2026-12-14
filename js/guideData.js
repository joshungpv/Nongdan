// Nội dung mẫu cho cẩm nang. Chỉ là gợi ý chung, không thay cho hướng dẫn của cán bộ khuyến nông.
export const GUIDE = [
  { crop: 'sau_rieng', order: 1, title: 'Phục hồi sau thu hoạch', when: 'Khoảng 0–30 ngày sau thu',
    body: '- Tỉa cành khô, cành sâu bệnh, cành mọc vô hiệu trong tán.\n- Dọn vườn, gom trái rụng, lá bệnh.\n- Bón phân hữu cơ hoai mục kết hợp phân có đạm để cây ra đọt mới.\n- Tưới giữ ẩm đều, khơi rãnh thoát nước nếu còn mưa.\n- Ghi lại lô nào ra trái ít, cây nào yếu để chăm riêng.' },
  { crop: 'sau_rieng', order: 2, title: 'Nuôi cơi đọt', when: 'Cơi 1 và cơi 2, mỗi cơi khoảng 30–45 ngày',
    body: '- Giữ ẩm, bón cân đối để đọt ra đều cả cây.\n- Theo dõi rầy phấn, sâu ăn lá, bọ trĩ trên đọt non.\n- Theo dõi bệnh xì mủ, nứt thân ở gốc, nhất là sau mưa.\n- Ghi ngày ra đọt mỗi lô để biết khi nào đọt già.' },
  { crop: 'sau_rieng', order: 3, title: 'Xử lý ra hoa', when: 'Khi cơi cuối đã già, lá xanh đậm',
    body: '- Giảm dần rồi ngưng tưới để tạo khô hạn, tuỳ thời tiết và kinh nghiệm vườn.\n- Bón phân giàu lân và kali theo khuyến cáo.\n- Che phủ, giữ gốc sạch.\n- Theo dõi mắt cua, mầm hoa nhú trên cành.' },
  { crop: 'sau_rieng', order: 4, title: 'Ra hoa, đậu trái', when: 'Từ lúc nhú mầm hoa tới đậu trái non',
    body: '- Tưới lại từ từ khi mầm hoa đã ra, tránh tưới đẫm đột ngột.\n- Tỉa bớt chùm hoa, giữ chùm ở cành lớn, khoảng cách hợp lý.\n- Hạn chế phun thuốc lúc hoa nở rộ.\n- Ghi ngày xổ nhụy vào Lịch (mục Đợt hoa) để app tính tuổi trái.' },
  { crop: 'sau_rieng', order: 5, title: 'Nuôi trái', when: 'Từ đậu trái tới khoảng 2–3 tuần trước thu',
    body: '- Tỉa trái lần 1, lần 2: bỏ trái méo, nhỏ, sâu.\n- Bón phân theo từng giai đoạn trái, tăng kali ở giai đoạn cuối.\n- Giữ ẩm đều, tránh lúc khô lúc ướt làm sượng cơm, rụng trái.\n- Cột, chống cành mang nhiều trái.\n- Theo dõi sâu đục trái, rệp sáp, bệnh thối trái.' },
  { crop: 'sau_rieng', order: 6, title: 'Trước thu hoạch', when: 'Khoảng 2–3 tuần trước ngày thu dự kiến',
    body: '- Ngưng bón phân đạm, giảm tưới.\n- Xem tuổi trái trong Lịch. Số ngày tới lúc thu tuỳ giống, bà con sửa theo vườn mình.\n- Kiểm tra trái chín (gai, cuống, tiếng gõ) trước khi cắt.\n- Chuẩn bị nhân công, dây, dụng cụ, chỗ để trái.' },

  { crop: 'ca_phe', order: 1, title: 'Sau thu hoạch', when: 'Sau khi hái xong',
    body: '- Tỉa cành khô, cành vô hiệu, cành sâu bệnh.\n- Dọn vườn, làm cỏ quanh gốc.\n- Bón phân hữu cơ, bón vôi nếu đất chua.' },
  { crop: 'ca_phe', order: 2, title: 'Tưới ra hoa', when: 'Mùa khô',
    body: '- Tưới đợt 1 khi mầm hoa đã đủ, tưới đủ nước cho hoa nở đều.\n- Các đợt sau cách nhau tuỳ thời tiết và độ ẩm đất.\n- Ghi ca tưới để app nhắc lịch tưới tiếp theo.' },
  { crop: 'ca_phe', order: 3, title: 'Nuôi quả', when: 'Mùa mưa',
    body: '- Bón phân chia nhiều lần theo mùa mưa.\n- Tỉa chồi vượt, rong tán.\n- Theo dõi rệp sáp, mọt đục quả, bệnh gỉ sắt.' },
  { crop: 'ca_phe', order: 4, title: 'Thu hoạch', when: 'Khi quả chín đỏ phần lớn',
    body: '- Hái quả chín, hạn chế hái quả xanh.\n- Phơi hoặc sấy ngay, tránh để đống lâu bị mốc.\n- Ghi ca thu hoạch và công hái để biết chi phí cả vụ.' },

  { crop: 'tieu', order: 1, title: 'Phục hồi sau thu hoạch', when: 'Sau khi hái xong',
    body: '- Tỉa dây khô, dây sâu bệnh, buộc lại dây vào trụ.\n- Bón phân hữu cơ, phân có đạm cho dây ra chồi mới.\n- Tưới giữ ẩm nếu còn mùa khô.' },
  { crop: 'tieu', order: 2, title: 'Đầu mùa mưa: ra hoa', when: 'Khi bắt đầu có mưa',
    body: '- Bón phân để dây ra gié đều.\n- Khơi rãnh thoát nước, không để đọng nước ở gốc.\n- Theo dõi bệnh chết nhanh, chết chậm.' },
  { crop: 'tieu', order: 3, title: 'Nuôi hạt', when: 'Giữa và cuối mùa mưa',
    body: '- Bón phân theo giai đoạn, tăng kali khi hạt lớn.\n- Làm cỏ, giữ tủ gốc.\n- Theo dõi rệp sáp gốc, tuyến trùng, nấm.' },
  { crop: 'tieu', order: 4, title: 'Thu hoạch', when: 'Khi gié có vài hạt chín đỏ',
    body: '- Hái theo đợt, gié chín trước hái trước.\n- Phơi khô đều, bảo quản nơi khô ráo.\n- Ghi ca thu hoạch và công hái.' }
];
