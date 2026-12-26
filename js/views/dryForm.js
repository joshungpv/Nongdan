// Phơi, sấy xong: trừ số ký tươi trong nhà, cộng số ký khô. Lô của mẻ phơi dùng để tính kg/cây (kg/trụ với tiêu) theo hàng khô.
import { S, byId, sorted, save, remove } from '../store.js';
import { esc, uid, today, num, numIn, toNum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt } from '../ui.js';
import { productOptions, seasonOf, cropOf, cropsOf, isFresh, stockOf, inStock, DRY_OF, HARVEST_DEFAULT } from '../sales.js';
import { freshInPlots, splitWord } from '../plotKg.js';
import { plotField, bindPlotField } from './plotPick.js';

const same = (a, b) => String(a || '').trim().toLocaleLowerCase('vi') === String(b || '').trim().toLocaleLowerCase('vi');
// Lô của lần hái gần nhất ra hàng tươi này (cùng ngày thì lần ghi sau cùng)
const lastPlotsOf = from => [...(S.sales || [])].filter(x => x.kind === 'thu' && same(x.product, from))
  .sort((a, b) => b.date.localeCompare(a.date) || (b.updatedAt || 0) - (a.updatedAt || 0))[0]?.plotIds?.filter(id => byId('plots', id)) || [];

// Lần hái gần nhất ra một hàng tươi (để chọn sẵn hàng vừa hái, không phải hàng còn nhiều ký nhất)
const lastPick = p => [...(S.sales || [])].filter(x => x.kind === 'thu' && same(x.product, p)).map(x => x.date).sort().at(-1) || '';
// Hàng tươi trong nhà của cây trồng ở các lô đã chọn; chưa có thì tên hàng tươi mặc định của cây
function freshFor(ids, fresh) {
  const crops = [...cropsOf(ids)];
  if (crops.length !== 1) return '';
  return fresh.find(x => cropOf(x.product) === crops[0])?.product || (isFresh(HARVEST_DEFAULT[crops[0]]) ? HARVEST_DEFAULT[crops[0]] : '');
}

const plotNames = ids => ids.map(id => byId('plots', id)?.name).filter(Boolean).join(', ');
const inOrder = ids => sorted('plots').map(p => p.id).filter(id => ids.includes(id)); // lô theo thứ tự lô, không theo thứ tự bấm

export function openDry(rec, preset = {}) {
  const isNew = !rec;
  const skip = rec ? rec.id : '';
  // Số ký tươi điền sẵn: của các lô đã chọn (chưa phơi), không chọn lô thì cả số trong nhà
  const freshOf = (from, ids) => ids.length ? Math.min(freshInPlots(from, ids, skip), stockOf(from)) : stockOf(from);
  let qtyTyped = !isNew;
  const t = today();
  const fresh = inStock().filter(x => isFresh(x.product)).sort((a, b) => lastPick(b.product).localeCompare(lastPick(a.product)) || b.qty - a.qty);
  let typed = !isNew || !!preset.from; // tự gõ hay chọn hàng tươi rồi thì đổi lô không đổi hàng
  const from = rec ? rec.from : preset.from || fresh[0]?.product || productOptions().find(isFresh) || '';
  const d = rec ? { ...rec, fromQty: numIn(rec.fromQty), qty: numIn(rec.qty), plotIds: [...(rec.plotIds || [])] }
    : { id: uid(), kind: 'phoi', date: t, seasonId: seasonOf(t), plotIds: lastPlotsOf(from), from, fromQty: '', product: DRY_OF[cropOf(from)] || '', qty: '', note: '' };
  if (isNew) d.fromQty = numIn(freshOf(d.from, d.plotIds));
  let multi = d.plotIds.length > 1;
  const freshNames = [...new Set([...productOptions().filter(isFresh), ...fresh.map(x => x.product)])];
  const dryNames = productOptions().filter(p => !isFresh(p));
  const draw = () => `
    <p class="small muted" style="margin-top:0">Ghi khi phơi, sấy xong một mẻ. App trừ số ký tươi trong nhà, cộng số ký khô, và tính kg/${esc(splitWord(S.plots.map(p => p.id)).split(',')[0])} theo hàng khô.</p>
    <div class="g2">
      <label><span>Ngày phơi xong</span><input id="d-date" type="date" value="${esc(d.date)}"></label>
      <label><span>Của vụ</span><select id="d-season">${opt('', '(theo ngày)', d.seasonId)}${sorted('seasons', 'from').reverse().map(s => opt(s.id, s.name, d.seasonId)).join('')}</select></label>
    </div>
    <p class="small" style="margin:6px 0 4px"><b>Hái ở lô</b> <span class="muted">(${multi ? 'bấm để chọn hoặc bỏ từng lô' : 'phơi chung cả vườn, không theo lô thì bấm Cả vườn'})</span></p>
    ${plotField('data-plot', d.plotIds, { all: 'Cả vườn' })}
    ${S.plots.length > 1 ? `<p class="row" style="margin:4px 0"><button type="button" class="btn sm ghost" data-multi>${multi ? 'Chỉ chọn một lô' : '+ Chọn thêm lô (phơi chung)'}</button></p>` : ''}
    <div class="g2">
      <label><span>Hàng tươi</span><input id="d-from" list="dl-fresh" value="${esc(d.from)}" placeholder="VD: Tiêu tươi"></label>
      <label><span>Số ký tươi</span><input id="d-fqty" inputmode="decimal" value="${esc(d.fromQty)}" placeholder="VD: 1.500"></label>
    </div>
    <div class="g2">
      <label><span>Ra hàng khô</span><input id="d-product" list="dl-dry" value="${esc(d.product)}" placeholder="VD: Tiêu khô"></label>
      <label><span>Số ký khô</span><input id="d-qty" inputmode="decimal" value="${esc(d.qty)}" placeholder="VD: 540"></label>
    </div>
    <p class="small muted" id="d-left" style="margin:4px 0"></p>
    <p class="small" id="d-ratio" style="margin:4px 0"></p>
    <label><span>Ghi chú</span><input id="d-note" value="${esc(d.note)}" placeholder="VD: Phơi 4 nắng"></label>
    <datalist id="dl-fresh">${freshNames.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <datalist id="dl-dry">${dryNames.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`;
  const b = sheet(isNew ? 'Ghi phơi xong' : 'Sửa lần phơi', draw());
  const bindPlots = () => bindPlotField(b, 'data-plot', () => d.plotIds, { all: 'Cả vườn' });
  bindPlots();
  const v = id => b.querySelector(id).value;
  const read = () => {
    d.date = v('#d-date') || t; d.seasonId = v('#d-season');
    d.from = v('#d-from').trim(); d.fromQty = v('#d-fqty');
    d.product = v('#d-product').trim(); d.qty = v('#d-qty'); d.note = v('#d-note').trim();
  };
  const ratio = () => {
    const f = toNum(v('#d-fqty')), q = toNum(v('#d-qty'));
    b.querySelector('#d-ratio').innerHTML = f > 0 && q > 0 && q < f ? `Cứ <b>${num(f / q)}</b> kg tươi ra 1 kg khô (khô bằng ${num(q / f * 100)}% tươi).` : '';
  };
  const left = () => {
    const from = v('#d-from').trim(), el = b.querySelector('#d-left');
    el.textContent = d.plotIds.length && from ? `${plotNames(d.plotIds)} còn ${num(freshInPlots(from, d.plotIds, skip))} kg ${from} chưa phơi.` : '';
  };
  ratio(); left();
  b.oninput = e => { if (e.target.id === 'd-from') typed = true; if (e.target.id === 'd-fqty') qtyTyped = true; ratio(); left(); };
  b.onchange = e => {
    if (e.target.id === 'd-date' && isNew) b.querySelector('#d-season').value = seasonOf(e.target.value);
    if (e.target.id === 'd-from' && !v('#d-product').trim()) b.querySelector('#d-product').value = DRY_OF[cropOf(e.target.value)] || '';
  };
  b.onclick = async e => {
    const c = e.target.closest('[data-plot]');
    if (c) {
      read(); const id = c.dataset.plot;
      // Như Thu hoạch: bấm lô khác là đổi lô, bấm lại lô đang chọn thì vẫn giữ (dùng thử 26/12: trước đây bỏ chọn
      // thành cả vườn). Phơi chung nhiều lô thì bấm "+ Chọn thêm lô" trước; không theo lô thì bấm Cả vườn.
      if (!id) d.plotIds = [];
      else if (multi) d.plotIds = d.plotIds.includes(id) ? d.plotIds.filter(x => x !== id) : inOrder([...d.plotIds, id]);
      else d.plotIds = [id];
      const f = !typed && freshFor(d.plotIds, fresh);
      if (f && !same(f, d.from)) { d.from = f; d.product = DRY_OF[cropOf(f)] || d.product; }
      if (!qtyTyped) d.fromQty = numIn(freshOf(d.from, d.plotIds));
      b.innerHTML = draw(); bindPlots(); ratio(); left(); return;
    }
    if (e.target.closest('[data-multi]')) {
      read(); multi = !multi;
      if (!multi && d.plotIds.length > 1) d.plotIds = d.plotIds.slice(-1);
      b.innerHTML = draw(); bindPlots(); ratio(); left(); return;
    }
    if (e.target.closest('[data-del]')) {
      if (await ask('Xoá lần phơi này? Số ký tươi sẽ được tính lại là còn trong nhà.')) { await remove('sales', d.id); closeSheet(); toast('Đã xoá'); }
      return;
    }
    if (!e.target.closest('[data-save]')) return;
    read();
    const fromQty = toNum(d.fromQty), qty = toNum(d.qty);
    if (!d.from || !d.product) return toast('Nhập hàng tươi và hàng khô, VD: Tiêu tươi ra Tiêu khô');
    if (!(fromQty > 0) || !(qty > 0)) return toast('Nhập số ký tươi đem phơi và số ký khô được');
    if (qty >= fromQty) return toast('Số ký khô phải ít hơn số ký tươi. Kiểm tra lại hai ô số ký.');
    const have = stockOf(d.from) + (rec && same(rec.from, d.from) ? +rec.fromQty || 0 : 0);
    const inPlots = d.plotIds.length ? freshInPlots(d.from, d.plotIds, skip) : Infinity;
    if (have < fromQty && !await ask(`Trong nhà đang có ${num(have)} kg ${d.from}, ít hơn ${num(fromQty)} kg đem phơi. Vẫn lưu?`, 'Vẫn lưu', false)) return;
    if (have >= fromQty && inPlots + 0.01 < fromQty && !await ask(`${plotNames(d.plotIds)} chỉ còn ${num(inPlots)} kg ${d.from} chưa phơi, ít hơn ${num(fromQty)} kg đem phơi. Nếu mẻ này có hàng của lô khác thì bấm + Chọn thêm lô rồi chọn lô đó. Vẫn lưu?`, 'Vẫn lưu', false)) return;
    await save('sales', { ...d, plotIds: inOrder(d.plotIds), fromQty, qty });
    closeSheet(); toast(`Đã ghi: ${num(fromQty)} kg ${d.from} ra ${num(qty)} kg ${d.product}`);
  };
}
