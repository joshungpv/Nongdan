// Bảng quy tắc từng loại cây: mọi điều app phải làm khác nhau theo cây trồng ghi ở một chỗ, rồi soát cả bảng.
// Lượt 2 (vụ cà phê cắt đôi mùa hái), lượt 3 (sầu riêng gọi là trụ, kế hoạch không theo đợt hoa), lượt 5 ("kg/trụ" cho cà phê)
// đều là một quy tắc theo cây bị sót ở một màn. Thêm loại cây mới vào CROPS (js/store.js) thì phải thêm một dòng ở bảng này,
// nếu không bài "bảng có đủ mọi loại cây" sẽ báo.
//
// Ý nghĩa từng cột:
//   donVi       đếm cây hay trụ (tiêu leo trụ nên đếm trụ)
//   vuTuThang   vụ gợi ý bắt đầu từ tháng nào; null là 12 tháng tính từ tháng này
//   muaHai      các tháng thường hái ở Tây Nguyên, Đông Nam Bộ; vụ gợi ý không được bắt đầu giữa mùa hái
//   haiVe       nông sản gợi ý khi ghi thu hoạch; phoiRa: phơi, sấy xong ra gì (null là bán tươi)
//   keHoach     có kế hoạch mẫu cả năm; theoDotHoa: kế hoạch mẫu dời theo đợt hoa đã ghi trong Lịch
//   ngayHoaToiThu  số ngày từ đợt hoa tới thu, mặc định trong Lịch
//   tenVuon     một tên vườn mà app phải đoán ra đúng cây này khi thêm lô đầu tiên
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const QUY_TAC = {
  tieu: { donVi: 'trụ', vuTuThang: 5, muaHai: [1, 2, 3, 4], haiVe: 'Tiêu tươi', phoiRa: 'Tiêu khô', keHoach: true, theoDotHoa: false, ngayHoaToiThu: 270, camNang: true, tenVuon: 'Vườn tiêu anh Tư' },
  ca_phe: { donVi: 'cây', vuTuThang: 10, muaHai: [10, 11, 12, 1], haiVe: 'Cà phê tươi', phoiRa: 'Cà phê nhân', keHoach: true, theoDotHoa: false, ngayHoaToiThu: 270, camNang: true, tenVuon: 'Rẫy cà phê Đắk Mil' },
  sau_rieng: { donVi: 'cây', vuTuThang: null, muaHai: null, haiVe: 'Sầu riêng', phoiRa: null, keHoach: true, theoDotHoa: true, ngayHoaToiThu: 105, camNang: true, tenVuon: 'Vườn sầu riêng chú Bảy' },
  khac: { donVi: 'cây', vuTuThang: null, muaHai: null, haiVe: '', phoiRa: null, keHoach: false, theoDotHoa: false, ngayHoaToiThu: 120, camNang: false, tenVuon: 'Vườn nhà Ba' },
};

const env = await setup();
const { S, store, tick } = env;
after(() => env.close());
const { CROPS, treeWord } = store;
const { HARVEST_DEFAULT, DRY_OF, PRODUCTS, isFresh, cropOf } = await import('../js/sales.js');
const { PLAN_TEMPLATES, templateDates } = await import('../js/planTemplates.js');
const { seasonGuess, cropFromName } = await import('../js/views/settings.js');
const { splitWord } = await import('../js/plotKg.js');
const { GUIDE: guideRows } = await import('../js/guideData.js');

test('bảng có đủ mọi loại cây của app, và app không có quy tắc cho cây ngoài bảng', () => {
  assert.deepEqual(Object.keys(QUY_TAC).sort(), Object.keys(CROPS).sort(), 'thêm hay bớt cây trong CROPS thì sửa bảng QUY_TAC');
  for (const [ten, bang] of [['HARVEST_DEFAULT', HARVEST_DEFAULT], ['DRY_OF', DRY_OF], ['PRODUCTS', PRODUCTS], ['PLAN_TEMPLATES', PLAN_TEMPLATES]])
    for (const k of Object.keys(bang)) assert.ok(k in QUY_TAC, `${ten} có cây "${k}" không có trong bảng`);
  for (const g of guideRows) if (g.crop) assert.ok(g.crop in QUY_TAC, `cẩm nang có cây "${g.crop}" không có trong bảng`);
});

for (const [crop, q] of Object.entries(QUY_TAC)) {
  const ten = CROPS[crop]?.name || crop;
  test(`quy tắc ${ten}`, async () => {
    // Đơn vị đếm
    assert.equal(treeWord(crop), q.donVi, `${ten}: đếm theo ${q.donVi}`);
    await store.save('plots', { id: 'q-' + crop, name: 'Lô ' + ten, crop, trees: 100 });
    assert.equal(splitWord(['q-' + crop]), q.donVi, `${ten}: chia chi phí, số ký theo ${q.donVi}`);

    // Vụ gợi ý: đúng tháng bắt đầu, đủ 12 tháng, không cắt đôi mùa hái
    for (const t of ['2026-03-15', '2026-07-01', '2026-12-22']) {
      const v = seasonGuess(crop, t);
      const from = +v.from.slice(5, 7);
      assert.equal(from, q.vuTuThang ?? +t.slice(5, 7), `${ten}: vụ gợi ý ngày ${t} bắt đầu tháng ${q.vuTuThang ?? 'này'}`);
      assert.equal(v.from.slice(8), '01');
      const end = new Date(v.to); end.setDate(end.getDate() + 1);
      assert.equal(end.toISOString().slice(5, 10), v.from.slice(5, 10), `${ten}: vụ dài đúng 12 tháng`);
    }
    if (q.muaHai) {
      // Tháng bắt đầu vụ không nằm giữa mùa hái (được trùng tháng hái đầu tiên)
      const inside = q.muaHai.slice(1).includes(q.vuTuThang);
      assert.ok(!inside, `${ten}: vụ bắt đầu tháng ${q.vuTuThang} cắt đôi mùa hái ${q.muaHai.join(', ')}`);
    }

    // Thu hoạch, phơi
    assert.equal(HARVEST_DEFAULT[crop] || '', q.haiVe, `${ten}: hái về gợi ý "${q.haiVe}"`);
    assert.equal(DRY_OF[crop] || null, q.phoiRa, `${ten}: phơi xong ra "${q.phoiRa}"`);
    if (q.haiVe) {
      assert.equal(isFresh(q.haiVe), !!q.phoiRa, `${ten}: "${q.haiVe}" ${q.phoiRa ? 'là hàng tươi phải phơi' : 'bán tươi, không phơi'}`);
      assert.ok((PRODUCTS[crop] || []).includes(q.haiVe), `${ten}: danh sách nông sản có "${q.haiVe}"`);
      assert.equal(cropOf(q.haiVe), crop, `${ten}: app nhận ra "${q.haiVe}" là của ${ten}`);
    }
    if (q.phoiRa) {
      assert.ok((PRODUCTS[crop] || []).includes(q.phoiRa));
      assert.equal(cropOf(q.phoiRa), crop);
      assert.equal(isFresh(q.phoiRa), false);
    }

    // Kế hoạch mẫu: có hay không, ngày thu nằm trong mùa hái, dời theo đợt hoa
    assert.equal(!!PLAN_TEMPLATES[crop], q.keHoach, `${ten}: ${q.keHoach ? 'có' : 'không có'} kế hoạch mẫu`);
    if (q.keHoach && q.muaHai) for (const x of PLAN_TEMPLATES[crop].filter(x => x.type === 'thu'))
      assert.ok(q.muaHai.includes(x.m), `${ten}: kế hoạch mẫu thu ngày ${x.d}/${x.m}, ngoài mùa hái`);
    if (q.keHoach) {
      const flo = { id: 'f', plotId: 'q-' + crop, date: '2026-12-10', days: q.ngayHoaToiThu };
      const r = templateDates(crop, 2027, [flo]);
      if (q.theoDotHoa) {
        const harvest = new Date(2026, 11, 10 + q.ngayHoaToiThu);
        const want = `${harvest.getFullYear()}-${String(harvest.getMonth() + 1).padStart(2, '0')}-${String(harvest.getDate()).padStart(2, '0')}`;
        assert.equal(r.list.find(x => x.type === 'thu')?.date, want, `${ten}: kế hoạch mẫu thu đúng ngày tính từ đợt hoa`);
      } else assert.equal(r.flower, null, `${ten}: kế hoạch mẫu không dời theo đợt hoa`);
    }
    assert.equal(CROPS[crop].days, q.ngayHoaToiThu, `${ten}: từ hoa tới thu mặc định ${q.ngayHoaToiThu} ngày`);

    // Đoán cây theo tên vườn, cẩm nang
    assert.equal(cropFromName(q.tenVuon), crop === 'khac' ? '' : crop, `${ten}: "${q.tenVuon}"`);
    assert.equal(guideRows.some(g => g.crop === crop), q.camNang, `${ten}: ${q.camNang ? 'có' : 'không có'} cẩm nang`);
    await store.remove('plots', 'q-' + crop); await tick(10);
  });
}

test('không có lỗi ngầm', () => { assert.equal(S.plots.length, 0); assert.deepEqual(env.errors, []); });
