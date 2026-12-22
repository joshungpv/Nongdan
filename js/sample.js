// Vườn mẫu để bấm thử. Mọi số liệu đều là ví dụ.
import { S, save, saveShift, savePurchase, setSettings, quietly } from './store.js';
import { uid, today, addDays, ymd } from './util.js';
import { sampleIdsNow } from './sampleWipe.js';

export const loadSample = () => quietly(seed);

async function seed() {
  const t = today();
  const d = n => addDays(t, n);
  await setSettings({ sample: true, gardenName: 'Vườn mẫu', waterEvery: 10 });

  const plots = [
    { id: uid(), name: 'Lô A', crop: 'ca_phe', trees: 1100, area: '1 ha', year: '2015' },
    { id: uid(), name: 'Lô B', crop: 'tieu', trees: 800, area: '0,6 ha', year: '2018', rows: 20, cols: 40, rowStart: 'sát đường đi' },
    { id: uid(), name: 'Lô C', crop: 'sau_rieng', trees: 120, area: '0,8 ha', year: '2019' }
  ];
  for (const p of plots) await save('plots', p);
  const [A, B, C] = plots.map(p => p.id);

  const items = {
    npk: { name: 'NPK 16-16-8', kind: 'phan', unit: 'kg', min: 100, q: 800, p: 18000 },
    ure: { name: 'Phân Ure', kind: 'phan', unit: 'kg', min: 50, q: 200, p: 12000 },
    kali: { name: 'Kali', kind: 'phan', unit: 'kg', min: 50, q: 150, p: 14000 },
    huuco: { name: 'Phân hữu cơ vi sinh', kind: 'phan', unit: 'bao', min: 5, q: 40, p: 180000 },
    rep: { name: 'Thuốc trừ rệp', kind: 'thuoc', unit: 'chai', min: 3, q: 8, p: 120000 },
    nam: { name: 'Thuốc trị nấm', kind: 'thuoc', unit: 'gói', min: 5, q: 12, p: 45000 },
    bam: { name: 'Chất bám dính', kind: 'thuoc', unit: 'chai', min: 2, q: 4, p: 35000 },
    dau: { name: 'Dầu chạy máy', kind: 'vattu', unit: 'lít', min: 20, q: 120, p: 22000 }
  };
  for (const v of Object.values(items)) {
    v.id = uid();
    await save('items', { id: v.id, name: v.name, kind: v.kind, unit: v.unit, min: v.min });
    await save('moves', { id: uid(), itemId: v.id, date: d(-75), qty: Math.round(v.q * 0.4), price: Math.round(v.q * 0.4) * v.p, kind: 'open', note: 'Tồn đầu' });
  }
  const I = k => items[k].id;

  // Hai đại lý: một lần mua chịu trả dần, một lần trả đủ
  const dealers = [
    { id: uid(), name: 'Đại lý Ba Hùng', phone: '', note: 'Phân bón, chợ huyện' },
    { id: uid(), name: 'Cửa hàng thuốc Tám Lợi', phone: '', note: '' }
  ];
  for (const x of dealers) await save('dealers', x);
  const line = k => { const v = items[k]; const q = Math.round(v.q * 0.6); return { itemId: v.id, qty: q, price: q * Math.round(v.p * 1.05) }; };
  const buys = [
    [-40, dealers[0].id, ['npk', 'ure', 'kali', 'huuco'], 10000000, 'Mua chịu, hẹn trả sau thu hoạch'],
    [-40, dealers[1].id, ['rep', 'nam', 'bam'], null, ''],
    [-40, '', ['dau'], null, 'Cây xăng đầu xã']
  ];
  for (const [n, dealerId, keys, paidNow, note] of buys) {
    const lines = keys.map(line);
    const total = lines.reduce((a, l) => a + l.price, 0);
    await savePurchase({ id: uid(), date: d(n), dealerId, note, paidNow: paidNow ?? total }, lines);
  }
  await save('dealerPays', { id: uid(), dealerId: dealers[0].id, amount: 5000000, date: d(-15), note: 'Trả bớt' });

  const workers = [
    { id: uid(), name: 'Anh Tư', phone: '', rate: 300000 },
    { id: uid(), name: 'Chị Năm', phone: '', rate: 280000 },
    { id: uid(), name: 'Út Hiền', phone: '', rate: 250000 }
  ];
  for (const w of workers) await save('workers', w);
  const [W1, W2, W3] = workers.map(w => w.id);

  const recPhun = { id: uid(), name: 'Phun rệp sáp', task: 'phun', unit: 'phuy 200 lít', lines: [{ itemId: I('rep'), qty: 0.5 }, { itemId: I('bam'), qty: 0.2 }], note: 'Phun kỹ chùm quả, phun lúc trời mát.' };
  const recBon = { id: uid(), name: 'Bón thúc mùa mưa', task: 'bon', unit: '100 cây', lines: [{ itemId: I('npk'), qty: 30 }, { itemId: I('kali'), qty: 8 }], note: '' };
  const recNam = { id: uid(), name: 'Phun phòng nấm sầu riêng', task: 'phun', unit: 'phuy 200 lít', lines: [{ itemId: I('nam'), qty: 2 }, { itemId: I('bam'), qty: 0.2 }], note: '' };
  for (const r of [recPhun, recBon, recNam]) await save('recipes', r);

  const L = (w, rate, cong = 1) => ({ workerId: w, cong, rate });
  const shifts = [
    [-58, 'cat', [A], 'Nắng', [], [L(W1, 300000), L(W2, 280000)], 0, 'Tỉa cành tăm, cành khô lô A'],
    [-52, 'tuoi', [A], 'Nắng', [], [L(W3, 250000)], 350000, 'Tưới đợt 1, dầu máy bơm'],
    [-47, 'bon', [A], 'Có mây', [[I('npk'), 330], [I('kali'), 88]], [L(W1, 300000), L(W2, 280000)], 0, ''],
    [-42, 'tuoi', [A, B], 'Nắng', [[I('dau'), 18]], [L(W3, 250000)], 0, ''],
    [-38, 'phun', [A], 'Có mây', [[I('rep'), 2], [I('bam'), 0.8]], [L(W1, 300000)], 0, 'Rệp sáp chùm quả, phun 4 phuy'],
    [-33, 'co', [B], 'Nắng', [], [L(W2, 280000), L(W3, 250000)], 0, 'Làm cỏ gốc tiêu'],
    [-30, 'bon', [C], 'Mưa nhẹ', [[I('huuco'), 12], [I('ure'), 20]], [L(W1, 300000)], 0, 'Bón hữu cơ sau thu hoạch'],
    [-26, 'tuoi', [C], 'Nắng', [[I('dau'), 10]], [L(W3, 250000, 0.5)], 0, ''],
    [-21, 'phun', [C], 'Có mây', [[I('nam'), 6], [I('bam'), 0.6]], [L(W1, 300000)], 0, 'Đọt non có rầy, xì mủ 2 cây góc lô'],
    [-17, 'tuoi', [A, B], 'Nắng', [[I('dau'), 16]], [L(W3, 250000)], 0, ''],
    [-12, 'cat', [C], 'Nắng', [], [L(W1, 300000), L(W2, 280000)], 0, 'Tỉa cành, cột chống cành trái'],
    [-9, 'bon', [B], 'Mưa nhẹ', [[I('npk'), 160], [I('ure'), 40]], [L(W2, 280000), L(W3, 250000)], 0, ''],
    [-6, 'tuoi', [C], 'Nắng', [[I('dau'), 8]], [L(W3, 250000, 0.5)], 0, ''],
    [-3, 'phun', [B], 'Có mây', [[I('nam'), 3], [I('bam'), 0.4]], [L(W1, 300000)], 0, 'Lá vàng rải rác, phòng nấm'],
    [-1, 'tuoi', [A], 'Nắng', [[I('dau'), 14]], [L(W3, 250000)], 0, ''],
    [0, 'co', [A], 'Nắng', [], [L(W2, 280000), L(W3, 250000)], 0, '']
  ];
  for (const [n, type, plotIds, weather, mats, labor, other, note] of shifts) {
    await saveShift({ id: uid(), date: d(n), type, plotIds, weather, materials: mats.map(([itemId, qty]) => ({ itemId, qty })), labor, other, otherNote: other ? 'Dầu máy bơm' : '', note, photoIds: [], recipeId: '', tanks: '' });
  }
  for (const [w, amt, n] of [[W1, 2000000, -30], [W2, 1500000, -30], [W3, 1000000, -10]]) {
    await save('payments', { id: uid(), workerId: w, amount: amt, date: d(n), note: 'Trả tiền mặt' });
  }

  const y = +t.slice(0, 4), m = +t.slice(5, 7);
  const sy = m >= 2 ? y : y - 1;
  const vu = uid();
  await save('seasons', { id: vu, name: `Vụ ${sy}–${sy + 1}`, from: `${sy}-02-01`, to: ymd(new Date(sy + 1, 1, 0)) });

  // Thu hoạch và bán mẫu: tiêu lô B, một lần người mua còn thiếu tiền
  await save('sales', { id: uid(), kind: 'thu', date: d(-60), seasonId: vu, plotIds: [B], product: 'Tiêu khô', qty: 2400, note: 'Phơi 4 nắng' });
  await save('sales', { id: uid(), kind: 'ban', date: d(-45), seasonId: vu, product: 'Tiêu khô', qty: 1500, price: 140000, buyer: 'Thương lái Năm', received: 210000000, note: '' });
  await save('sales', { id: uid(), kind: 'ban', date: d(-10), seasonId: vu, product: 'Tiêu khô', qty: 600, price: 148000, buyer: 'Đại lý Ba Mến', received: 50000000, note: 'Hẹn trả nốt cuối tháng' });

  // Sơ đồ trụ mẫu ở lô B: vài trụ vàng lá gần nhau, một trụ chết đã trồng dặm, một việc giao cho Anh Tư
  const post = (row, col, x) => save('posts', { id: `${B}:${row}:${col}`, plotId: B, row, col, status: '', note: '', date: d(-3), photoIds: [], job: '', workerId: '', jobDone: false, log: [], ...x });
  await post(3, 12, { status: 'benh', note: 'Vàng lá', date: d(-4), job: 'Phun thuốc gốc', workerId: W1 });
  await post(3, 13, { status: 'benh', note: 'Vàng lá', date: d(-2) });
  await post(4, 12, { status: 'theo_doi', note: 'Lá hơi nhạt', date: d(-2) });
  await post(9, 30, { status: 'dam', note: 'Trồng dặm thay trụ chết nhanh', date: d(-40) });
  await post(15, 5, { status: 'trong', note: 'Hàng ngắn' });
  await save('reminders', { id: uid(), title: 'Phun phòng nấm lô C', date: d(2), every: 15, plotId: C });
  await save('reminders', { id: uid(), title: 'Mua thêm thuốc trừ rệp', date: d(1), every: '', plotId: '' });
  await save('reminders', { id: uid(), title: 'Tỉa trái sầu riêng lần 2', date: d(5), every: '', plotId: C });
  await save('flowers', { id: uid(), plotId: C, date: d(-48), days: 105, note: 'Ra hoa đợt 1' });

  // Kế hoạch mẫu: vài việc dự kiến sắp tới, một việc trễ hạn, một việc đã làm
  const plan = (n, type, title, plotIds, extra = {}) => save('plans', { id: uid(), date: d(n), type, title, plotIds, materials: [], labor: 0, other: 0, note: '', shiftId: '', ...extra });
  await plan(-3, 'co', 'Làm cỏ lô B', [B], { labor: 500000, done: true });
  await plan(-1, 'phun', 'Phun phòng rệp sáp lô A', [A], { materials: [{ itemId: I('rep'), qty: 1 }, { itemId: I('bam'), qty: 0.5 }], labor: 280000 });
  await plan(3, 'bon', 'Bón phân lô A', [A], { materials: [{ itemId: I('npk'), qty: 200 }, { itemId: I('kali'), qty: 50 }], labor: 600000, note: 'Chờ đất đủ ẩm' });
  await plan(12, 'cat', 'Tỉa chồi vượt', [A, B], { labor: 900000 });
  await plan(25, 'bon', 'Bón phân nuôi trái sầu riêng', [C], { materials: [{ itemId: I('kali'), qty: 60 }, { itemId: I('huuco'), qty: 6 }], labor: 400000 });
  await plan(45, 'thu', 'Thu hoạch cà phê đợt 1', [A], { labor: 4500000, other: 600000, note: 'Thuê thêm người hái' });
  await plan(75, 'tuoi', 'Tưới ra hoa cà phê đợt 1', [A], { materials: [{ itemId: I('dau'), qty: 20 }], labor: 300000 });

  // Sổ tay mẫu: ghi chú bà con tự rút ra
  await save('notes', { id: uid(), date: d(-20), crop: 'ca_phe', plotIds: [A], title: 'Rệp sáp cà phê mùa khô', q: 'cà phê tháng 12 rệp sáp phun thuốc gì', url: '',
    summary: 'Rệp sáp hay bám ở chùm quả, cuống hoa khi trời khô. Kiểm tra vài cây mỗi lô, thấy nhiều mới phun, phun kỹ vào chùm quả.\nLiều lượng theo nhãn thuốc, hỏi thêm đại lý.' });
  await save('notes', { id: uid(), date: d(-5), crop: 'sau_rieng', plotIds: [C], title: 'Tỉa trái lần 2', q: '', url: '',
    summary: 'Năm ngoái để trái dày quá, nhiều trái méo. Năm nay tỉa sớm hơn, mỗi chùm giữ 1 đến 2 trái đẹp.' });

  // Thời tiết mẫu để xem giao diện khi chưa có mạng
  const time = [], code = [], tmax = [], tmin = [], rain = [], prob = [];
  const r = [0, 4.2, 12.5, 0, 0, 1.1, 0, 0, 0, 3.4, 15.8, 6, 0, 0];
  for (let i = -7; i < 7; i++) {
    time.push(d(i)); const mm = r[i + 7];
    rain.push(mm); code.push(mm > 10 ? 63 : mm > 0 ? 61 : i % 3 ? 2 : 1);
    tmax.push(29 + (i % 3)); tmin.push(20 + (i % 2)); prob.push(i >= 0 ? (mm > 0 ? 70 : 15) : null);
  }
  await setSettings({
    weather: { at: Date.now(), sample: true, data: { current: { temperature_2m: 27, relative_humidity_2m: 72, precipitation: 0, weather_code: 2, wind_speed_10m: 9 }, daily: { time, weather_code: code, temperature_2m_max: tmax, temperature_2m_min: tmin, precipitation_sum: rain, precipitation_probability_max: prob } } },
    place: S.settings.place || 'Vị trí mẫu'
  });
  // Nhớ dòng nào là mẫu, để lúc xoá vườn mẫu giữ lại phần bà con tự ghi thêm
  await setSettings({ sampleIds: sampleIdsNow() });
}
