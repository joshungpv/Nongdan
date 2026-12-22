// Số liệu phải khớp: với mỗi vườn dùng thử (tests/vuonThu.js) và vườn mẫu, soát các điều luôn phải đúng,
// không phụ thuộc vào một con số cụ thể. Các lượt dùng thử 3 mảnh, lượt 2, 3, 5 đều tìm ra lỗi thuộc loại này:
// một lô ra hai số ở hai màn, chi phí chung dồn sai lô, hái chung chia ký đều, tiền lẻ tới từng đồng.
//  1. Chi phí: tổng các lô (kể cả Cả vườn) bằng tổng chi phí; phần Theo lô sau khi chia Cả vườn cũng bằng tổng.
//  2. Thu hoạch & bán: chi phí các lô cộng lại bằng chi phí vụ; mỗi lô cùng một số với màn Chi phí.
//  3. Số ký: hái chung nhiều lô chia theo số cây, trụ; ký không tự sinh ra hay mất đi khi chia lô, khi phơi.
//  4. Trên màn hình: các số tiền của thẻ Theo lô ở Chi phí cộng lại bằng tổng chi phí đang hiện.
//  5. Chữ: vườn không trồng tiêu thì mọi màn và các hộp nhập không gọi cây là "trụ" (lượt 3, lượt 5).
//     Chỉ chừa tên chức năng "Sơ đồ trụ".
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';
import { VUON, wipe } from './vuonThu.js';

const env = await setup();
const { S, store, tick, $, go } = env;
after(() => env.close());
const { plotRows } = await import('../js/views/costs.js');
const { seasonReport } = await import('../js/sales.js');
const { plotBalances } = await import('../js/plotKg.js');

const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const near = (a, b, msg, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${Math.round(a)} khác ${Math.round(b)}`);
const fold = s => String(s || '').trim().toLocaleLowerCase('vi');
const moneyOf = t => +String(t).replace(/[^\d-]/g, '');

/** Soát mọi điều về số cho vườn đang có trong sổ */
function soat(ten, season) {
  // 1. Chi phí
  const c = store.costs(season.from, season.to, 'use');
  assert.ok(c.total > 0, `${ten}: vườn có chi phí`);
  near(c.phan + c.thuoc + c.vattu + c.cong + c.khac, c.total, `${ten}: các nhóm chi phí cộng lại bằng tổng`);
  near(sum(c.plots), c.total, `${ten}: chi phí các lô và Cả vườn cộng lại bằng tổng`);
  const { rows } = plotRows(c.plots);
  if (S.plots.length) {
    assert.ok(!('_all' in rows), `${ten}: Theo lô đã chia hết phần Cả vườn vào các lô`);
    near(sum(rows), c.total, `${ten}: Theo lô ở Chi phí cộng lại bằng tổng chi phí`);
  }
  // 2. Thu hoạch & bán
  const r = seasonReport(season);
  near(r.cost, c.total, `${ten}: chi phí vụ ở Thu hoạch bằng màn Chi phí`);
  near(r.plots.reduce((a, p) => a + p.cost, 0), r.cost, `${ten}: chi phí các lô ở Thu hoạch cộng lại bằng chi phí vụ`);
  for (const p of r.plots) {
    if (!p.plot) continue;
    near(p.cost, rows[p.id] || 0, `${ten}: lô ${p.name} cùng một số chi phí ở Chi phí và Thu hoạch`);
  }
  // 3. Số ký
  const ss = S.sales.filter(s => s.date >= season.from && s.date <= season.to);
  const kg = plotBalances(ss);
  const want = {};
  for (const s of ss) {
    if (s.kind === 'thu') want[fold(s.product)] = (want[fold(s.product)] || 0) + +s.qty;
    if (s.kind === 'phoi') {
      want[fold(s.from)] = (want[fold(s.from)] || 0) - +s.fromQty;
      want[fold(s.product)] = (want[fold(s.product)] || 0) + +s.qty;
    }
  }
  for (const [prod, q] of Object.entries(want)) {
    const got = Object.values(kg).reduce((a, m) => a + (m[prod] || 0), 0);
    near(got, q, `${ten}: số ký ${prod} của các lô cộng lại bằng số đã ghi`, 0.01);
  }
  for (const s of ss.filter(x => x.kind === 'thu' && (x.plotIds || []).length > 1)) {
    const trees = s.plotIds.map(id => +store.byId('plots', id)?.trees || 0);
    if (!trees.every(t => t > 0)) continue;
    const one = plotBalances([s]);
    const per = s.plotIds.map((id, i) => (one[id]?.[fold(s.product)] || 0) / trees[i]);
    for (const x of per) near(x, per[0], `${ten}: hái chung ${s.qty} kg chia theo số cây (kg mỗi cây như nhau)`, 1e-6);
  }
  return c;
}

/** Màn Chi phí, xem theo vụ: các số tiền ở thẻ Theo lô cộng lại bằng tổng đang hiện */
async function soatManChiPhi(ten, c) {
  await go('#chi-phi');
  $('#view [data-m="vu"]')?.click(); await tick(30);
  const card = [...$('#view').querySelectorAll('article')].find(a => a.querySelector('h3')?.textContent === 'Theo lô');
  assert.ok(card, `${ten}: màn Chi phí có thẻ Theo lô`);
  card.querySelector('[data-allplots]')?.click(); await tick(30);
  const again = [...$('#view').querySelectorAll('article')].find(a => a.querySelector('h3')?.textContent === 'Theo lô');
  const vals = [...again.querySelectorAll('li .end')].map(e => moneyOf(e.textContent));
  assert.equal(vals.length, S.plots.length, `${ten}: mỗi lô một dòng, không còn dòng Cả vườn riêng`);
  // Mỗi dòng làm tròn tới đồng nên lệch tối đa nửa đồng mỗi lô
  near(vals.reduce((a, b) => a + b, 0), c.total, `${ten}: các dòng Theo lô trên màn cộng lại bằng tổng chi phí`, S.plots.length);
}

for (const [ten, dung] of Object.entries(VUON)) {
  test(`số liệu khớp: ${ten}`, async () => {
    await wipe(store); await tick(20);
    const { b } = await dung(store); await tick(20);
    const c = soat(ten, b.season);
    await soatManChiPhi(ten, c);
  });
}

test('số liệu khớp: vườn mẫu', async () => {
  await wipe(store); await tick(20);
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  for (const season of S.seasons) soat(`vườn mẫu, ${season.name}`, season);
});

const SCREENS = ['hom-nay', 'nhat-ky', 'kho', 'cong-thuc', 'nhan-cong', 'chi-phi', 'thu-hoach', 'lich', 'ke-hoach', 'cam-nang', 'nhap-file', 'nhom', 'cai-dat', 'du-lieu', 'so-do'];
const FORMS = [['nhat-ky', '[data-new]'], ['thu-hoach', '[data-harvest]'], ['thu-hoach', '[data-dry]'], ['thu-hoach', '[data-sale]'],
  ['lich', '[data-newflo]'], ['ke-hoach', '[data-new]'], ['so-do', '.pmap [data-r="1"][data-c="1"]'], ['cai-dat', '[data-plot]']];
const truWords = t => [...t.replace(/\s+/g, ' ').replace(/sơ đồ trụ/giu, '').matchAll(/.{0,30}(?<!\p{L})trụ(?!\p{L}).{0,20}/gu)].map(m => m[0]);

for (const ten of ['sầu riêng 2 lô', 'cà phê mùa hái 3 lô']) {
  test(`chữ khớp loại cây: ${ten} không gọi cây là trụ`, async () => {
    await wipe(store); await tick(20);
    await VUON[ten](store);
    for (const p of [...S.plots]) await store.save('plots', { ...p, rows: 10, cols: 12 });
    await tick(30);
    const bad = [];
    for (const s of SCREENS) { await go('#' + s); await tick(30); bad.push(...truWords($('#view').textContent).map(x => `màn ${s}: ${x}`)); }
    for (const [s, sel] of FORMS) {
      await go('#' + s); await tick(30);
      const b = $('#view ' + sel);
      assert.ok(b, `${ten}: màn ${s} có nút ${sel}`);
      b.click(); await tick(60);
      bad.push(...truWords($('dialog[open]')?.textContent || '').map(x => `hộp ${sel} ở ${s}: ${x}`));
      $('dialog[open] [data-close]')?.click(); await tick(20);
    }
    assert.deepEqual(bad, [], `${ten}: còn chữ "trụ"`);
  });
}

test('không có lỗi ngầm', () => assert.deepEqual(env.errors, []));
