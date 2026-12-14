// Ghi thu hoạch, ghi một lần bán, ghi người mua trả thêm tiền
import { S, byId, sorted, save, remove } from '../store.js';
import { esc, uid, today, num, money, toNum, toMoney } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip } from '../ui.js';
import { productOptions, buyerNames, buyerOwed, saleTotal, seasonOf } from '../sales.js';

const seasonSelect = sel => `<label><span>Của vụ</span><select id="h-season">${opt('', '(theo ngày)', sel)}${sorted('seasons', 'from').reverse().map(s => opt(s.id, s.name, sel)).join('')}</select></label>`;
const lists = () => `<datalist id="dl-product">${productOptions().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
  <datalist id="dl-buyer">${buyerNames().map(p => `<option value="${esc(p)}">`).join('')}</datalist>`;
const foot = isNew => `<div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`;
async function del(b, e, rec, what) {
  if (!e.target.closest('[data-del]')) return false;
  if (await ask(`Xoá ${what}?`)) { await remove('sales', rec.id); closeSheet(); toast('Đã xoá'); }
  return true;
}

// Sản lượng hái về
export function openHarvest(rec) {
  const isNew = !rec;
  const t = today();
  const h = rec ? { ...rec, plotIds: [...(rec.plotIds || [])] } : { id: uid(), kind: 'thu', date: t, seasonId: seasonOf(t), plotIds: [], product: productOptions()[0] || '', qty: '', note: '' };
  const draw = () => `
    <div class="g2">
      <label><span>Ngày</span><input id="h-date" type="date" value="${esc(h.date)}"></label>
      ${seasonSelect(h.seasonId)}
    </div>
    <p class="small" style="margin:6px 0 4px"><b>Lô</b> <span class="muted">(không chọn là cả vườn)</span></p>
    <div class="chips">${sorted('plots').map(p => chip('data-plot', p.id, p.name, h.plotIds.includes(p.id))).join('')}</div>
    <div class="g2">
      <label><span>Nông sản</span><input id="h-product" list="dl-product" value="${esc(h.product)}" placeholder="VD: Tiêu khô"></label>
      <label><span>Số ký</span><input id="h-qty" inputmode="decimal" value="${esc(h.qty)}" placeholder="VD: 1200"></label>
    </div>
    <label><span>Ghi chú</span><input id="h-note" value="${esc(h.note)}" placeholder="VD: Hái đợt 1, phơi 4 nắng"></label>
    ${lists()}${foot(isNew)}`;
  const b = sheet(isNew ? 'Ghi thu hoạch' : 'Sửa thu hoạch', draw());
  const read = () => {
    h.date = b.querySelector('#h-date').value || t;
    h.seasonId = b.querySelector('#h-season').value;
    h.product = b.querySelector('#h-product').value.trim();
    h.qty = toNum(b.querySelector('#h-qty').value);
    h.note = b.querySelector('#h-note').value.trim();
  };
  b.onclick = async e => {
    const c = e.target.closest('[data-plot]');
    if (c) { read(); const id = c.dataset.plot; h.plotIds = h.plotIds.includes(id) ? h.plotIds.filter(x => x !== id) : [...h.plotIds, id]; b.innerHTML = draw(); return; }
    if (await del(b, e, h, 'lần thu hoạch này')) return;
    if (!e.target.closest('[data-save]')) return;
    read();
    if (!h.product) return toast('Nhập tên nông sản, VD: Tiêu khô');
    if (!(h.qty > 0)) return toast('Nhập số ký hái được');
    await save('sales', h); closeSheet(); toast(`Đã ghi ${num(h.qty)} kg ${h.product}`);
  };
  b.addEventListener('change', e => { if (e.target.id === 'h-date' && isNew) b.querySelector('#h-season').value = seasonOf(e.target.value); });
}

// Một lần bán: số ký, giá, người mua, tiền nhận ngay
export function openSale(rec) {
  const isNew = !rec;
  const t = today();
  const s = rec ? { ...rec } : { id: uid(), kind: 'ban', date: t, seasonId: seasonOf(t), product: productOptions()[0] || '', qty: '', price: '', buyer: '', received: '', note: '', full: true };
  if (rec) s.full = saleTotal(rec) > 0 && +rec.received >= saleTotal(rec);
  const b = sheet(isNew ? 'Ghi bán' : 'Sửa lần bán', `
    <div class="g2">
      <label><span>Ngày bán</span><input id="s-date" type="date" value="${esc(s.date)}"></label>
      ${seasonSelect(s.seasonId)}
    </div>
    <div class="g2">
      <label><span>Nông sản</span><input id="s-product" list="dl-product" value="${esc(s.product)}" placeholder="VD: Tiêu khô"></label>
      <label><span>Số ký</span><input id="s-qty" inputmode="decimal" value="${esc(s.qty)}" placeholder="VD: 1000"></label>
    </div>
    <div class="g2">
      <label><span>Giá mỗi ký (đ)</span><input id="s-price" inputmode="numeric" value="${esc(s.price)}" placeholder="VD: 145000"></label>
      <label><span>Người mua</span><input id="s-buyer" list="dl-buyer" value="${esc(s.buyer)}" placeholder="VD: Thương lái Năm"></label>
    </div>
    <p class="small" id="s-total" style="margin:4px 0"></p>
    <label class="check"><input type="checkbox" id="s-full"${s.full ? ' checked' : ''}> Đã nhận đủ tiền</label>
    <label id="s-recwrap"${s.full ? ' hidden' : ''}><span>Đã nhận lúc bán (đ)</span><input id="s-rec" inputmode="numeric" value="${esc(s.full ? '' : s.received)}" placeholder="VD: 50000000"></label>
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
  show();
  b.oninput = show;
  b.onchange = e => { if (e.target.id === 's-date' && isNew) b.querySelector('#h-season').value = seasonOf(e.target.value); show(); };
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
    delete s.full;
    await save('sales', s); closeSheet();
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
      <label><span>Số tiền (đ)</span><input id="r-amt" inputmode="numeric" value="${esc(r.amount || (isNew && owe > 0 ? owe : ''))}"></label>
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
  if (r.kind === 'thu') openHarvest(r); else if (r.kind === 'ban') openSale(r); else openReceive(r.buyer, r);
}
export const hasSales = () => (S.sales || []).length > 0;
