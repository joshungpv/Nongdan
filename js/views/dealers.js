// Đại lý: mua chịu, trả dần. Hiện trong mục Kho, thẻ "Đại lý".
import { S, byId, sorted, save, remove, purchaseLines, purchaseTotal, purchasePaidNow, dealerBought, dealerPaid, dealerOwed, dealerOwedTotal } from '../store.js';
import { esc, uid, today, fmtDate, money, numIn, toMoney } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { openBuy } from './stock.js';

const oweText = o => o > 0 ? `<b class="bad">Nợ ${money(o)}</b>` : o < 0 ? `<span class="good">Trả dư ${money(-o)}</span>` : '<span class="muted">Đã trả đủ</span>';

export function renderDealers(box) {
  const list = sorted('dealers').sort((a, b) => dealerOwed(b.id) - dealerOwed(a.id));
  const total = dealerOwedTotal();
  box.innerHTML = `
  <article class="card" style="margin-bottom:14px"><p class="muted">Tổng còn nợ đại lý</p><p class="big-num ${total > 0 ? 'bad' : ''}">${money(total)}</p></article>
  ${list.length ? `<ul class="list">${list.map(d => {
    const n = S.purchases.filter(p => p.dealerId === d.id).length;
    return `<li class="tap" data-dealer="${d.id}"><div class="main"><b>${esc(d.name)}</b><span class="small muted">${n} lần mua · đã mua ${money(dealerBought(d.id))}${d.phone ? ' · ' + esc(d.phone) : ''}</span></div><span class="end">${oweText(dealerOwed(d.id))}</span></li>`;
  }).join('')}</ul>` : '<p class="empty">Chưa có đại lý. Khi nhập hàng, chọn "+ Đại lý mới" để ghi mua chịu, trả dần.</p>'}`;
  box.onclick = e => {
    const d = e.target.closest('[data-dealer]');
    if (d) openDealerDetail(byId('dealers', d.dataset.dealer));
  };
}

export function openDealer(dl) {
  const isNew = !dl;
  const d = dl ? { ...dl } : { id: uid(), name: '', phone: '', note: '' };
  const b = sheet(isNew ? 'Đại lý mới' : 'Sửa đại lý', `
    <label><span>Tên đại lý</span><input id="d-name" value="${esc(d.name)}" placeholder="VD: Đại lý Ba Hùng"></label>
    <div class="g2">
      <label><span>Số điện thoại</span><input id="d-phone" inputmode="tel" value="${esc(d.phone)}"></label>
      <label><span>Ghi chú</span><input id="d-note" value="${esc(d.note)}" placeholder="VD: chợ huyện"></label>
    </div>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-save]')) {
      d.name = b.querySelector('#d-name').value.trim();
      if (!d.name) return toast('Nhập tên đại lý');
      d.phone = b.querySelector('#d-phone').value.trim();
      d.note = b.querySelector('#d-note').value.trim();
      await save('dealers', d);
      return isNew ? (closeSheet(), toast('Đã lưu')) : openDealerDetail(d);
    }
    if (e.target.closest('[data-del]')) {
      if (S.purchases.some(p => p.dealerId === d.id) || S.dealerPays.some(p => p.dealerId === d.id)) return toast('Đại lý đã có lần mua hoặc lần trả nên không xoá được');
      if (await ask(`Xoá ${d.name}?`)) { await remove('dealers', d.id); closeSheet(); toast('Đã xoá'); }
    }
  };
}

function openDealerDetail(d) {
  const rows = [];
  for (const p of S.purchases.filter(p => p.dealerId === d.id)) {
    const lines = purchaseLines(p.id);
    const names = lines.map(m => byId('items', m.itemId)?.name || '?');
    rows.push({ date: p.date, text: `Mua ${lines.length} món`, sub: names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : ''), amt: purchaseTotal(p), purchase: p.id, ord: 0 });
    const now = purchasePaidNow(p);
    if (now > 0) rows.push({ date: p.date, text: 'Trả lúc mua', sub: '', amt: -now, ord: 1 });
  }
  for (const pay of S.dealerPays.filter(p => p.dealerId === d.id)) rows.push({ date: pay.date, text: 'Trả nợ', sub: pay.note || '', amt: -pay.amount, pay: pay.id, ord: 1 });
  rows.sort((a, b) => b.date.localeCompare(a.date) || b.ord - a.ord);
  const o = dealerOwed(d.id);
  const b = sheet(d.name, `
    <div class="g2">
      <div><p class="muted small">Đã mua</p><p><b>${money(dealerBought(d.id))}</b></p></div>
      <div><p class="muted small">Đã trả</p><p><b>${money(dealerPaid(d.id))}</b></p></div>
      <div class="wide"><p class="muted small">${o < 0 ? 'Trả dư' : 'Còn nợ'}</p><p class="big-num ${o > 0 ? 'bad' : o < 0 ? 'good' : ''}">${money(Math.abs(o))}</p></div>
    </div>
    ${d.phone ? `<p class="small muted">Điện thoại: ${esc(d.phone)}</p>` : ''}
    <div class="row"><button class="btn pri sm" data-pay>Trả nợ</button><button class="btn sm" data-buy>Nhập hàng</button><button class="btn sm" data-edit>Sửa thông tin</button></div>
    <h3>Lịch sử</h3>
    ${rows.length ? `<ul class="list">${rows.map(r => `<li${r.purchase ? ` class="tap" data-purchase="${r.purchase}"` : ''}><div class="main"><b>${esc(r.text)}</b><span class="small muted">${fmtDate(r.date)}${r.sub ? ' · ' + esc(r.sub) : ''}</span></div><span class="end ${r.amt < 0 ? 'good' : ''}">${r.amt < 0 ? '−' : '+'}${money(Math.abs(r.amt))}</span>${r.pay ? `<button class="icon" data-rmpay="${r.pay}" aria-label="Xoá lần trả này">✕</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Chưa có.</p>'}`);
  b.onclick = async e => {
    if (e.target.closest('[data-pay]')) return openDealerPay(d);
    if (e.target.closest('[data-edit]')) return openDealer(d);
    if (e.target.closest('[data-buy]')) return openBuy({ p: { id: uid(), date: today(), dealerId: d.id, note: '', paidNow: '' }, lines: [{ itemId: '', qty: '', price: '' }], pay: 'chiu', newDealer: '' });
    const rp = e.target.closest('[data-rmpay]');
    if (rp) { if (await ask('Xoá lần trả nợ này?')) { await remove('dealerPays', rp.dataset.rmpay); openDealerDetail(d); } return; }
    const pu = e.target.closest('[data-purchase]');
    if (pu) openBuy(byId('purchases', pu.dataset.purchase));
  };
}

function openDealerPay(d) {
  const o = Math.max(0, dealerOwed(d.id));
  const b = sheet('Trả nợ ' + d.name, `
    <p>Đang nợ <b>${money(o)}</b>.</p>
    <div class="g2">
      <label><span>Số tiền trả (đ)</span><input data-money id="dp-amt" inputmode="numeric" value="${numIn(o)}"></label>
      <label><span>Ngày</span><input id="dp-date" type="date" value="${today()}"></label>
    </div>
    <label><span>Ghi chú</span><input id="dp-note" placeholder="VD: chuyển khoản, trả sau thu hoạch"></label>
    <div class="sh-foot"><button class="btn pri" data-save>Ghi đã trả</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-save]')) return;
    const amt = toMoney(b.querySelector('#dp-amt').value);
    if (amt <= 0) return toast('Nhập số tiền');
    // Trả nhiều hơn số nợ thường là gõ dư số 0: hỏi trước khi ghi
    if (amt > o && !await ask(o > 0 ? `Đang nợ ${money(o)} mà ghi trả ${money(amt)}, dư ${money(amt - o)}. Vẫn ghi?` : `Đã trả đủ rồi, ghi thêm ${money(amt)} thì thành trả dư. Vẫn ghi?`, 'Vẫn ghi', false)) return;
    await save('dealerPays', { id: uid(), dealerId: d.id, amount: amt, date: b.querySelector('#dp-date').value || today(), note: b.querySelector('#dp-note').value.trim() });
    toast(`Đã ghi trả ${money(amt)}`);
    openDealerDetail(byId('dealers', d.id));
  };
}
