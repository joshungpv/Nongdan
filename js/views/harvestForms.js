// Ghi thu hoạch, ghi một lần bán, ghi người mua trả thêm tiền
import { S, byId, sorted, save, remove, setSettings, cropName, mainCrop } from '../store.js';
import { esc, uid, today, num, numIn, money, toNum, toMoney } from '../util.js';
import { sheet, closeSheet, ask, choose, toast, opt } from '../ui.js';
import { productOptions, buyerNames, buyerOwed, saleTotal, seasonOf, cropOf, inStock, stockOf, isFresh, cropsOf, harvestProductFor as productFor } from '../sales.js';
import { openShift } from './shiftForm.js';
import { openDry } from './dryForm.js';
import { plotField, bindPlotField } from './plotPick.js';
import { splitWord } from '../plotKg.js';
import { saleSeasonFor, seasonBalance, stockBySeason, seasonOn } from '../seasonStock.js';

// Bán: nông sản bán lần trước nếu trong nhà còn; không thì hàng khô của cây chính còn nhiều nhất
function saleProduct() {
  const last = S.settings.lastSaleProduct || '';
  const main = mainCrop();
  const rank = x => (isFresh(x.product) ? 0 : 2) + (cropOf(x.product) === main ? 1 : 0);
  const stock = inStock().sort((a, b) => rank(b) - rank(a) || b.qty - a.qty);
  if (last && stockOf(last) > 0) return last;
  return stock[0]?.product || last || productOptions()[0] || '';
}

const seasonSelect = sel => `<label><span>Của vụ</span><select id="h-season">${opt('', '(theo ngày)', sel)}${sorted('seasons', 'from').reverse().map(s => opt(s.id, s.name, sel)).join('')}</select></label>`;
const lists = () => `<datalist id="dl-product">${productOptions().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
  <datalist id="dl-buyer">${buyerNames().map(p => `<option value="${esc(p)}">`).join('')}</datalist>`;
const foot = isNew => `<div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`;
async function del(b, e, rec, what) {
  if (!e.target.closest('[data-del]')) return false;
  if (await ask(`Xoá ${what}?`)) { await remove('sales', rec.id); closeSheet(); toast('Đã xoá'); }
  return true;
}

// Sản lượng hái về. Nhớ lô và nông sản lần trước; nông sản đổi theo cây của lô cho tới khi tự gõ.
export function openHarvest(rec, preset = {}) {
  const isNew = !rec;
  const t = today();
  // Lô của lần thu hoạch ghi gần nhất, kể cả lần app tự ghi từ ca hái trả theo ký
  const lastThu = (S.sales || []).filter(x => x.kind === 'thu' && (x.plotIds || []).length).sort((x, y) => (y.updatedAt || 0) - (x.updatedAt || 0) || y.date.localeCompare(x.date))[0];
  const lastPlots = (lastThu ? lastThu.plotIds : S.settings.lastHarvestPlots || []).filter(id => byId('plots', id));
  const plotIds = preset.plotIds || lastPlots;
  const h = rec ? { ...rec, qty: numIn(rec.qty), plotIds: [...(rec.plotIds || [])] } : { id: uid(), kind: 'thu', date: preset.date || t, seasonId: seasonOf(preset.date || t), plotIds: [...plotIds], product: productFor(plotIds), qty: '', note: '' };
  let typed = !isNew, labor = !!preset.labor;
  // Bấm lô khác là đổi sang lô đó (thường hái từng lô một). Hái chung nhiều lô thì bấm "Chọn thêm lô".
  let multi = h.plotIds.length > 1;
  const forWhom = () => h.plotIds.length ? h.plotIds.map(id => byId('plots', id)?.name).filter(Boolean).join(', ') : 'cả vườn (không chọn lô)';
  const draw = () => `
    <div class="g2">
      <label><span>Ngày</span><input id="h-date" type="date" value="${esc(h.date)}"></label>
      ${seasonSelect(h.seasonId)}
    </div>
    <p class="small" style="margin:6px 0 4px"><b>Lô</b> <span class="muted">(${multi ? 'bấm để chọn hoặc bỏ từng lô' : 'hái không theo lô thì bấm Cả vườn'})</span></p>
    ${plotField('data-plot', h.plotIds, { all: 'Cả vườn' })}
    ${S.plots.length > 1 ? `<p class="row" style="margin:4px 0"><button type="button" class="btn sm ghost" data-multi>${multi ? 'Chỉ chọn một lô' : '+ Chọn thêm lô (hái chung)'}</button></p>` : ''}
    <div class="g2">
      <label><span>Nông sản</span><input id="h-product" list="dl-product" value="${esc(h.product)}" placeholder="VD: Tiêu tươi"></label>
      <label><span>Số ký</span><input id="h-qty" inputmode="decimal" value="${esc(h.qty)}" placeholder="VD: 1.200 hoặc 1,2 tấn"></label>
    </div>
    ${h.shiftId ? '<p class="small muted" style="margin:0">Dòng này app tự ghi từ ca hái trả theo ký. Sửa số ký người hái trong ca làm đó thì số ở đây đổi theo.</p>' : ''}
    ${isFresh(h.product) ? '<p class="small muted" style="margin:0">Phơi, sấy xong thì bấm <b>Phơi xong</b> ở Thu hoạch &amp; bán để ghi số ký khô.</p>' : ''}
    <label><span>Ghi chú</span><input id="h-note" value="${esc(h.note)}" placeholder="VD: Hái đợt 1"></label>
    ${isNew ? `<label class="check"><input type="checkbox" id="h-labor"${labor ? ' checked' : ''}> Ghi luôn ca công hái (người làm, tiền công)</label>` : ''}
    <p class="small" style="margin:8px 0 0">Ghi cho: <b>${esc(forWhom())}</b>${h.plotIds.length > 1 ? ` <span class="muted">· số ký chia cho các lô theo số ${esc(splitWord(h.plotIds))}</span>` : ''}</p>
    ${lists()}${foot(isNew)}`;
  const b = sheet(isNew ? 'Ghi thu hoạch' : 'Sửa thu hoạch', draw());
  const bindPlots = () => bindPlotField(b, 'data-plot', () => h.plotIds, { all: 'Cả vườn' });
  bindPlots();
  const read = () => {
    h.date = b.querySelector('#h-date').value || t;
    h.seasonId = b.querySelector('#h-season').value;
    h.product = b.querySelector('#h-product').value.trim();
    h.qty = b.querySelector('#h-qty').value;
    h.note = b.querySelector('#h-note').value.trim();
    if (isNew) labor = b.querySelector('#h-labor').checked;
  };
  b.onclick = async e => {
    const c = e.target.closest('[data-plot]');
    if (c) {
      read(); const id = c.dataset.plot;
      // Một lô: bấm lại lô đang chọn thì vẫn giữ (bà con bấm cho chắc), muốn ghi cả vườn thì bấm nút Cả vườn.
      // Trước đây bấm lại là bỏ chọn, số ký thành của cả vườn, lời lỗ từng lô sai.
      if (!id) h.plotIds = [];
      else if (multi) h.plotIds = h.plotIds.includes(id) ? h.plotIds.filter(x => x !== id) : [...h.plotIds, id];
      else h.plotIds = [id];
      if (!typed) h.product = productFor(h.plotIds);
      b.innerHTML = draw(); bindPlots(); return;
    }
    if (e.target.closest('[data-multi]')) {
      read(); multi = !multi;
      if (!multi && h.plotIds.length > 1) h.plotIds = h.plotIds.slice(-1);
      if (!typed) h.product = productFor(h.plotIds);
      b.innerHTML = draw(); bindPlots(); return;
    }
    if (await del(b, e, h, 'lần thu hoạch này')) return;
    if (!e.target.closest('[data-save]')) return;
    read();
    const qty = toNum(h.qty);
    if (!h.product) return toast('Nhập tên nông sản, VD: Tiêu khô');
    if (!(qty > 0)) return toast('Nhập số ký hái được');
    const crop = cropOf(h.product), crops = cropsOf(h.plotIds);
    if (crop && h.plotIds.length && !crops.has(crop)) {
      const names = h.plotIds.map(id => byId('plots', id)?.name).filter(Boolean).join(', ');
      // Nút chính là Sửa lại: lỡ tay bấm nút xanh thì không ghi nhầm nông sản
      if (await choose(`${names} trồng ${[...crops].map(cropName).join(', ').toLocaleLowerCase('vi')}, mà nông sản ghi là ${h.product}.`, [{ label: 'Sửa lại', kind: 'pri' }, { label: 'Vẫn lưu' }]) !== 1) return;
    }
    await save('sales', { ...h, qty });
    if (crop || crops.size === 1) await setSettings({ lastHarvestPlots: h.plotIds, harvestProducts: { ...(S.settings.harvestProducts || {}), [crop || [...crops][0]]: h.product } });
    closeSheet(); toast(`Đã ghi ${num(qty)} kg ${h.product}`);
    if (isNew && labor) openShift(null, { type: 'thu', date: h.date, plotIds: [...h.plotIds], note: `Hái ${num(qty)} kg ${h.product}`, harvestId: h.id });
  };
  b.addEventListener('input', e => { if (e.target.id === 'h-product') typed = true; });
  b.addEventListener('change', e => { if (e.target.id === 'h-date' && isNew) b.querySelector('#h-season').value = seasonOf(e.target.value); });
}

// Một lần bán: số ký, giá, người mua, tiền nhận ngay
export function openSale(rec) {
  const isNew = !rec;
  const t = today();
  const first = saleProduct();
  // Bán hàng để dành: chọn sẵn vụ cũ nhất còn hàng đó, không theo ngày bán
  const s = rec ? { ...rec, qty: numIn(rec.qty), price: numIn(rec.price), received: numIn(rec.received) } : { id: uid(), kind: 'ban', date: t, seasonId: saleSeasonFor(first, t), product: first, qty: '', price: '', buyer: '', received: '', note: '', full: true };
  if (rec) s.full = saleTotal(rec) > 0 && +rec.received >= saleTotal(rec);
  if (s.full) s.received = '';
  const b = sheet(isNew ? 'Ghi bán' : 'Sửa lần bán', `
    <div class="g2">
      <label><span>Ngày bán</span><input id="s-date" type="date" value="${esc(s.date)}"></label>
      ${seasonSelect(s.seasonId)}
    </div>
    <p class="small muted" id="s-left" style="margin:0 0 6px"></p>
    <div class="g2">
      <label><span>Nông sản</span><input id="s-product" list="dl-product" value="${esc(s.product)}" placeholder="VD: Tiêu khô"></label>
      <label><span>Số ký</span><input id="s-qty" inputmode="decimal" value="${esc(s.qty)}" placeholder="VD: 1.000"></label>
    </div>
    <div class="g2">
      <label><span>Giá mỗi ký (đ)</span><input data-money id="s-price" inputmode="numeric" value="${esc(s.price)}" placeholder="VD: 145.000"></label>
      <label><span>Người mua</span><input id="s-buyer" list="dl-buyer" value="${esc(s.buyer)}" placeholder="VD: Thương lái Năm"></label>
    </div>
    <p class="small" id="s-total" style="margin:4px 0"></p>
    <label class="check"><input type="checkbox" id="s-full"${s.full ? ' checked' : ''}> Đã nhận đủ tiền</label>
    <label id="s-recwrap"${s.full ? ' hidden' : ''}><span>Đã nhận lúc bán (đ)</span><input data-money id="s-rec" inputmode="text" value="${esc(s.received)}" placeholder="VD: 50tr hoặc 50.000.000"></label>
    <label><span>Ghi chú</span><input id="s-note" value="${esc(s.note)}"></label>
    ${lists()}${foot(isNew)}`);
  const v = id => b.querySelector(id).value;
  const show = () => {
    const tot = Math.round(toNum(v('#s-qty')) * toMoney(v('#s-price')));
    const full = b.querySelector('#s-full').checked;
    b.querySelector('#s-recwrap').hidden = full;
    const rest = full ? 0 : Math.max(0, tot - toMoney(v('#s-rec')));
    b.querySelector('#s-total').innerHTML = tot ? `Thành tiền <b>${money(tot)}</b>${rest ? `, người mua còn thiếu <b class="bad">${money(rest)}</b>` : ''}` : '';
  };
  // Dòng "Vụ ... còn ... kg chưa bán" dưới ô Của vụ
  let touched = !isNew;
  const seasonNow = () => byId('seasons', v('#h-season')) || seasonOn(v('#s-date') || t);
  const left = () => {
    const prod = v('#s-product').trim(), sea = seasonNow();
    if (!prod) return '';
    if (!sea) return 'Ngày bán chưa thuộc vụ nào.';
    const others = stockBySeason(prod, s.id).filter(x => x.season.id !== sea.id).map(x => `${esc(x.season.name)} còn ${num(x.qty)} kg`);
    return `${esc(sea.name)} còn ${num(Math.max(0, seasonBalance(prod, sea, s.id).left))} kg ${esc(prod)} chưa bán.${others.length ? ' ' + others.join(', ') + '.' : ''}`;
  };
  const showLeft = () => { b.querySelector('#s-left').innerHTML = left(); };
  show(); showLeft();
  b.oninput = () => { show(); showLeft(); };
  b.onchange = e => {
    if (e.target.id === 'h-season') touched = true;
    else if ((e.target.id === 's-date' || e.target.id === 's-product') && !touched) b.querySelector('#h-season').value = saleSeasonFor(v('#s-product').trim(), v('#s-date') || t);
    show(); showLeft();
  };
  b.onclick = async e => {
    if (await del(b, e, s, 'lần bán này')) return;
    if (!e.target.closest('[data-save]')) return;
    s.date = v('#s-date') || t; s.seasonId = v('#h-season');
    s.product = v('#s-product').trim(); s.qty = toNum(v('#s-qty')); s.price = toMoney(v('#s-price'));
    s.buyer = v('#s-buyer').trim(); s.note = v('#s-note').trim();
    const full = b.querySelector('#s-full').checked;
    if (!s.product) return toast('Nhập tên nông sản');
    if (!(s.qty > 0) || !(s.price > 0)) return toast('Nhập số ký và giá mỗi ký');
    s.received = full ? saleTotal(s) : Math.min(toMoney(v('#s-rec')), saleTotal(s));
    if (!full && !s.buyer) return toast('Còn thiếu tiền thì ghi tên người mua để nhớ đòi');
    // Trong nhà không đủ hàng: thường là chưa ghi phơi xong, hay chưa ghi thu hoạch
    const have = stockOf(s.product) + (rec && rec.product === s.product ? +rec.qty || 0 : 0);
    const tracked = (S.sales || []).some(x => (x.kind === 'thu' || x.kind === 'phoi') && cropOf(x.product || '') === cropOf(s.product));
    if (tracked && have < s.qty && !await ask(`Trong nhà đang có ${num(have)} kg ${s.product}, ít hơn ${num(s.qty)} kg đem bán. ${isFresh(s.product) ? '' : 'Nếu hàng phơi từ hàng tươi, ghi Phơi xong trước để app trừ tươi, cộng khô. '}Vẫn lưu?`, 'Vẫn lưu', false)) return;
    // Đủ hàng trong nhà nhưng vụ đã chọn không đủ: thường là hàng của vụ khác
    const sea = byId('seasons', s.seasonId) || seasonOn(s.date);
    const inSea = sea ? Math.max(0, seasonBalance(s.product, sea, s.id).left) : 0;
    if (tracked && have >= s.qty && sea && inSea < s.qty) {
      const others = stockBySeason(s.product, s.id).filter(x => x.season.id !== sea.id).map(x => `${x.season.name} còn ${num(x.qty)} kg`);
      if (!await ask(`${sea.name} còn ${num(inSea)} kg ${s.product}, ít hơn ${num(s.qty)} kg đem bán.${others.length ? ' ' + others.join(', ') + '.' : ''} Hàng của vụ khác thì bấm Thôi rồi đổi ô "Của vụ".`, 'Vẫn lưu', false)) return;
    }
    delete s.full;
    await save('sales', s);
    await setSettings({ lastSaleProduct: s.product });
    closeSheet();
    toast(full ? `Đã ghi bán ${money(saleTotal(s))}` : `Đã ghi. ${s.buyer} còn thiếu ${money(saleTotal(s) - s.received)}`);
  };
}

// Người mua trả thêm phần còn thiếu
export function openReceive(buyer, rec) {
  const isNew = !rec;
  const r = rec ? { ...rec } : { id: uid(), kind: 'thu_tien', date: today(), buyer: buyer || '', amount: '', note: '' };
  const owe = r.buyer ? buyerOwed(r.buyer) + (rec ? +rec.amount || 0 : 0) : 0;
  const b = sheet(isNew ? 'Ghi tiền người mua trả' : 'Sửa lần nhận tiền', `
    <label><span>Người mua</span><input id="r-buyer" list="dl-buyer" value="${esc(r.buyer)}"></label>
    ${owe > 0 ? `<p class="small muted">Đang còn thiếu ${money(owe)}.</p>` : ''}
    <div class="g2">
      <label><span>Ngày</span><input id="r-date" type="date" value="${esc(r.date)}"></label>
      <label><span>Số tiền (đ)</span><input data-money id="r-amt" inputmode="text" placeholder="VD: 4tr" value="${esc(numIn(r.amount || (isNew && owe > 0 ? owe : '')))}"></label>
    </div>
    <label><span>Ghi chú</span><input id="r-note" value="${esc(r.note)}" placeholder="VD: Chuyển khoản"></label>
    ${lists()}${foot(isNew)}`);
  b.onclick = async e => {
    if (await del(b, e, r, 'lần nhận tiền này')) return;
    if (!e.target.closest('[data-save]')) return;
    r.buyer = b.querySelector('#r-buyer').value.trim(); r.date = b.querySelector('#r-date').value || today();
    r.amount = toMoney(b.querySelector('#r-amt').value); r.note = b.querySelector('#r-note').value.trim();
    if (!r.buyer) return toast('Nhập tên người mua');
    if (!(r.amount > 0)) return toast('Nhập số tiền');
    await save('sales', r); closeSheet(); toast(`Đã ghi ${r.buyer} trả ${money(r.amount)}`);
  };
}

// Mở đúng form của một dòng
export function openSaleRow(id) {
  const r = byId('sales', id);
  if (!r) return;
  if (r.kind === 'thu') openHarvest(r); else if (r.kind === 'ban') openSale(r); else if (r.kind === 'phoi') openDry(r); else openReceive(r.buyer, r);
}
export const hasSales = () => (S.sales || []).length > 0;
