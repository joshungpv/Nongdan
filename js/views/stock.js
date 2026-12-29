// Kho phân thuốc, vật tư
import { S, KINDS, byId, sorted, save, remove, setSettings, itemQty, itemAvg, isLow, taskName, purchaseLines, purchaseTotal, purchasePaidNow, savePurchase, deletePurchase, dealerOwedTotal } from '../store.js';
import { renderDealers, openDealer } from './dealers.js';
import { thumb, itemPhoto, fillThumbs, photoPicker, removePhotos, photoUrl } from '../photos.js';
import { esc, uid, today, fmtDate, num, numIn, money, moneyShort, toNum, toMoney, sum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip } from '../ui.js';

export const title = 'Kho';
let kind = '';

let tab = 'hang';

export function render(root) {
  const owe = dealerOwedTotal();
  const tabs = `<div class="seg" role="group" aria-label="Xem" style="margin-bottom:12px"><button type="button" data-tab="hang" aria-pressed="${tab === 'hang'}">Hàng trong kho</button><button type="button" data-tab="daily" aria-pressed="${tab === 'daily'}">Đại lý${owe > 0 ? ` · nợ ${moneyShort(owe)}` : ''}</button></div>`;
  if (tab === 'daily') {
    root.innerHTML = `<div class="head"><h1>Kho</h1><button class="btn" data-newdealer>+ Đại lý</button><button class="btn pri" data-buy>+ Nhập hàng</button></div>${tabs}<div id="dealers"></div>`;
    renderDealers(root.querySelector('#dealers'));
  } else {
    const items = sorted('items').filter(i => !kind || i.kind === kind).sort((a, b) => isLow(b) - isLow(a));
    const value = sum(S.items, i => Math.max(0, itemQty(i.id)) * itemAvg(i.id));
    root.innerHTML = `
  <div class="head"><h1>Kho</h1><button class="btn" data-newitem>+ Mặt hàng</button><button class="btn pri" data-buy>+ Nhập hàng</button></div>
  ${tabs}
  <p class="sub">Hàng trong kho đang đáng khoảng <b>${money(value)}</b> (tính theo giá bình quân của hàng đang còn).</p>
  <div class="chips" style="margin:12px 0">${chip('data-kind', '', 'Tất cả', !kind)}${Object.entries(KINDS).map(([k, n]) => chip('data-kind', k, n, kind === k)).join('')}</div>
  ${items.length ? `<ul class="list">${items.map(i => {
    const q = itemQty(i.id);
    return `<li class="tap" data-item="${i.id}">${itemPhoto(i.id) ? thumb(itemPhoto(i.id)) : '<span class="thumb none" aria-hidden="true"></span>'}<div class="main"><b>${esc(i.name)}</b><span class="small muted">${KINDS[i.kind] || ''} · ${money(itemAvg(i.id))}/${esc(i.unit)}</span></div>
      <span class="end">${isLow(i) ? `<span class="badge low">Còn ${num(q)} ${esc(i.unit)}</span>` : `<b>${num(q)}</b> ${esc(i.unit)}`}</span></li>`;
  }).join('')}</ul>` : '<p class="empty">Kho trống. Bấm "Nhập hàng" để ghi phân thuốc, vật tư mua về.</p>'}`;
    fillThumbs(root);
  }

  root.onclick = e => {
    const tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; return render(root); }
    const k = e.target.closest('[data-kind]');
    if (k) { kind = k.dataset.kind; return render(root); }
    if (e.target.closest('[data-buy]')) return openBuy();
    if (e.target.closest('[data-newdealer]')) return openDealer();
    if (e.target.closest('[data-newitem]')) return openItem();
    const it = e.target.closest('[data-item]');
    if (it) openDetail(byId('items', it.dataset.item));
  };
}

// Mở thẳng mục Đại lý (từ màn hình Hôm nay)
export const showDealers = () => { tab = 'daily'; };

const UNIT_OF = { phan: 'kg', thuoc: 'chai', vattu: 'cái' };

export function openItem(item, after, lead = '') {
  const isNew = !item;
  const it = item ? { ...item } : { id: uid(), name: '', kind: 'phan', unit: 'kg', min: '' };
  const pk = photoPicker(it.photoIds || [], { label: 'Chụp ảnh' });
  const b = sheet(isNew ? 'Mặt hàng mới' : 'Sửa mặt hàng', `${lead ? `<p class="note">${esc(lead)}</p>` : ''}
    <label><span>Tên</span><input id="i-name" value="${esc(it.name)}" placeholder="VD: NPK 16-16-8"></label>
    <fieldset><legend>Ảnh sản phẩm</legend>
      <p class="note">Chụp mặt trước bao, nhãn chai để nhìn là biết đúng loại. Tối đa 3 ảnh.</p>
      ${pk.html()}
    </fieldset>
    <div class="g2">
      <label><span>Loại</span><select id="i-kind">${Object.entries(KINDS).map(([k, n]) => opt(k, n, it.kind)).join('')}</select></label>
      <label><span>Đơn vị</span><input id="i-unit" value="${esc(it.unit)}" list="units" placeholder="kg, lít, chai, bao"></label>
      <label><span>Báo khi còn dưới</span><input id="i-min" inputmode="decimal" value="${esc(numIn(it.min))}" placeholder="VD: 50"></label>
    </div>
    <datalist id="units"><option>kg</option><option>bao</option><option>lít</option><option>chai</option><option>gói</option><option>cuộn</option><option>cái</option></datalist>
    ${isNew ? `<div class="g2"><label><span>Tồn đầu (số lượng)</span><input id="i-q0" inputmode="decimal" placeholder="0"></label><label><span>Giá trị tồn đầu (đ)</span><input data-money id="i-p0" inputmode="numeric" placeholder="0"></label></div>` : ''}
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  pk.bind(b);
  // Đổi loại thì đổi luôn đơn vị, nếu đơn vị còn là đơn vị thường dùng của loại cũ
  b.querySelector('#i-kind').onchange = e => {
    const u = b.querySelector('#i-unit');
    if (!u.value.trim() || Object.values(UNIT_OF).includes(u.value.trim())) u.value = UNIT_OF[e.target.value] || u.value;
  };
  b.onclick = async e => {
    if (e.target.closest('[data-save]')) {
      it.name = b.querySelector('#i-name').value.trim();
      if (!it.name) return toast('Nhập tên mặt hàng');
      // Trùng tên mặt hàng đã có: hỏi dùng luôn mặt hàng đó, để kho không có hai dòng cùng tên
      const dup = isNew && S.items.find(o => o.name.trim().toLocaleLowerCase('vi') === it.name.toLocaleLowerCase('vi'));
      if (dup && await ask(`Kho đã có "${dup.name}" (${dup.unit}). Dùng mặt hàng này, không tạo thêm?`, 'Dùng mặt hàng đó', false)) { pk.discard(); return after ? after(dup) : (closeSheet(), toast('Kho đã có mặt hàng này')); }
      it.kind = b.querySelector('#i-kind').value;
      it.unit = b.querySelector('#i-unit').value.trim() || 'kg';
      it.min = toNum(b.querySelector('#i-min').value);
      it.photoIds = await pk.commit({ itemId: it.id });
      await save('items', it);
      if (isNew) {
        const q0 = toNum(b.querySelector('#i-q0').value), p0 = toMoney(b.querySelector('#i-p0').value);
        if (q0) await save('moves', { id: uid(), itemId: it.id, date: today(), qty: q0, price: p0, kind: 'open', note: 'Tồn đầu' });
      }
      if (after) return after(it);
      closeSheet(); toast('Đã lưu');
    }
    if (e.target.closest('[data-del]')) {
      const used = S.shifts.some(s => (s.materials || []).some(l => l.itemId === it.id));
      if (used) return toast('Mặt hàng đã dùng trong ca làm nên không xoá được');
      if (S.moves.some(m => m.itemId === it.id && m.purchaseId)) return toast('Mặt hàng có trong lần nhập hàng. Xoá lần nhập hàng đó trước');
      if (await ask(`Xoá "${it.name}" và lịch sử nhập kho của nó?`)) {
        for (const m of S.moves.filter(m => m.itemId === it.id)) await remove('moves', m.id);
        await removePhotos(item.photoIds);
        await remove('items', it.id); closeSheet(); toast('Đã xoá');
      }
    }
  };
}

// Nhập hàng: một lần mua có thể gồm nhiều món, cùng ngày, cùng đại lý.
// Trả đủ, trả một phần hay mua chịu; phần chưa trả thành nợ đại lý.
export function openBuy(arg = '') {
  if (!S.items.length) return openItem(null, it => openBuy(it.id), 'Kho chưa có mặt hàng nào. Tạo mặt hàng trước (VD phân NPK, vôi, thuốc), lưu xong sẽ sang bước nhập hàng.');
  const old = typeof arg === 'object' && arg ? arg : null;
  const st = arg && arg.lines && arg.p ? arg : old ? {
    p: { ...old, paidNow: numIn(old.paidNow) },
    lines: purchaseLines(old.id).map(m => ({ itemId: m.itemId, qty: numIn(m.qty), price: numIn(m.price) })),
    pay: !old.dealerId || purchasePaidNow(old) >= purchaseTotal(old) ? 'du' : +old.paidNow > 0 ? 'mot' : 'chiu',
    newDealer: ''
  } : {
    p: { id: uid(), date: today(), dealerId: S.settings.lastDealer && byId('dealers', S.settings.lastDealer) ? S.settings.lastDealer : '', note: '', paidNow: '' },
    lines: [{ itemId: typeof arg === 'string' ? arg : '', qty: '', price: '' }],
    pay: 'du', newDealer: ''
  };
  const isEdit = !!byId('purchases', st.p.id);
  st.pk ||= photoPicker(st.p.photoIds || [], { label: 'Chụp hoá đơn' });
  const total = () => sum(st.lines, l => toMoney(l.price));
  const line = (l, i) => {
    const it = byId('items', l.itemId);
    const q = toNum(l.qty), pr = toMoney(l.price);
    return `<div class="line buy" data-i="${i}">
      <select data-f="itemId" aria-label="Mặt hàng"><option value="">Chọn mặt hàng…</option>${sorted('items').map(x => opt(x.id, `${x.name} (${x.unit})`, l.itemId)).join('')}</select>
      <button type="button" class="icon" data-rmline="${i}" aria-label="Bỏ món này">✕</button>
      <input data-f="qty" inputmode="decimal" placeholder="Số lượng${it ? ' (' + esc(it.unit) + ')' : ''}" value="${esc(l.qty)}" aria-label="Số lượng">
      <input data-money data-f="price" inputmode="numeric" placeholder="Thành tiền (đ)" value="${esc(l.price)}" aria-label="Thành tiền">
      <span class="u">${it ? thumb(itemPhoto(it.id), 'sm') : ''}<span class="up">${q && pr ? `Đơn giá ${money(pr / q)}/${esc(it?.unit || '')}` : ''}</span></span>
    </div>`;
  };
  const payBtn = (v, n) => `<button type="button" data-pay="${v}" aria-pressed="${st.pay === v}">${n}</button>`;

  function draw() {
    const b = sheet(isEdit ? 'Sửa lần nhập hàng' : 'Nhập hàng', `
      <div class="g2">
        <label><span>Ngày</span><input id="b-date" type="date" value="${esc(st.p.date)}"></label>
        <label><span>Mua của đại lý</span><select id="b-dealer">${opt('', 'Không ghi đại lý', st.p.dealerId)}${sorted('dealers').map(d => opt(d.id, d.name, st.p.dealerId)).join('')}${opt('_new', '+ Đại lý mới…', st.p.dealerId)}</select></label>
      </div>
      ${st.p.dealerId === '_new' ? `<label><span>Tên đại lý mới</span><input id="b-newdealer" value="${esc(st.newDealer)}" placeholder="VD: Đại lý Ba Hùng"></label>` : ''}
      <h3>Các món</h3>
      <div class="buy-lines">${st.lines.map(line).join('')}</div>
      <div class="row"><button type="button" class="btn sm" data-addline>+ Thêm món</button><button type="button" class="btn sm ghost" data-newitem>Mặt hàng mới</button></div>
      <p class="buy-total">Tổng tiền: <b id="b-total">${money(total())}</b></p>
      ${st.p.dealerId ? `<div class="seg" role="group" aria-label="Trả tiền">${payBtn('du', 'Trả đủ')}${payBtn('mot', 'Trả một phần')}${payBtn('chiu', 'Mua chịu')}</div>
      ${st.pay === 'mot' ? `<label style="margin-top:10px"><span>Đã trả lúc mua (đ)</span><input data-money id="b-paid" inputmode="numeric" value="${esc(st.p.paidNow)}"></label>` : ''}
      <p class="note" id="b-owe"></p>` : '<p class="note">Không ghi đại lý thì tính là đã trả đủ. Mua chịu thì chọn đại lý.</p>'}
      <label><span>Ghi chú</span><input id="b-note" value="${esc(st.p.note)}" placeholder="VD: số hoá đơn, chở về rẫy"></label>
      <fieldset><legend>Ảnh hoá đơn</legend>${st.pk.html()}</fieldset>
      <div class="sh-foot">${isEdit ? '<button class="btn danger" data-del>Xoá</button>' : ''}<button class="btn pri" data-save>${isEdit ? 'Lưu' : 'Nhập kho'}</button></div>`);

    st.pk.bind(b);
    fillThumbs(b);
    const read = () => {
      st.p.date = b.querySelector('#b-date').value || today();
      st.p.note = b.querySelector('#b-note').value.trim();
      const nd = b.querySelector('#b-newdealer'); if (nd) st.newDealer = nd.value;
      const pd = b.querySelector('#b-paid'); if (pd) st.p.paidNow = pd.value;
      b.querySelectorAll('.line.buy').forEach(el => {
        const l = st.lines[+el.dataset.i];
        el.querySelectorAll('[data-f]').forEach(f => { l[f.dataset.f] = f.value; });
      });
    };
    const owe = () => {
      const o = b.querySelector('#b-owe'); if (!o) return;
      const t = total(), paidNow = st.pay === 'du' ? t : st.pay === 'chiu' ? 0 : Math.min(toMoney(st.p.paidNow), t);
      o.textContent = t ? (t - paidNow > 0 ? `Còn nợ đại lý ${money(t - paidNow)} cho lần mua này.` : 'Đã trả đủ cho lần mua này.') : '';
    };
    owe();
    b.oninput = e => {
      read();
      b.querySelector('#b-total').textContent = money(total());
      const el = e.target.closest('.line.buy');
      if (el) { const i = +el.dataset.i, l = st.lines[i], it = byId('items', l.itemId), q = toNum(l.qty), pr = toMoney(l.price); el.querySelector('.up').textContent = q && pr ? `Đơn giá ${money(pr / q)}/${it?.unit || ''}` : ''; }
      owe();
    };
    b.onchange = e => {
      if (e.target.id === 'b-dealer') { read(); st.p.dealerId = e.target.value; if (!st.p.dealerId) st.pay = 'du'; draw(); }
      else if (e.target.dataset.f === 'itemId') { read(); draw(); }
    };
    b.onclick = async e => {
      const pb = e.target.closest('[data-pay]');
      if (pb) { read(); st.pay = pb.dataset.pay; return draw(); }
      if (e.target.closest('[data-addline]')) { read(); st.lines.push({ itemId: '', qty: '', price: '' }); draw(); return b.querySelector(`.line.buy[data-i="${st.lines.length - 1}"] select`)?.focus(); }
      const rm = e.target.closest('[data-rmline]');
      if (rm) { read(); st.lines.splice(+rm.dataset.rmline, 1); if (!st.lines.length) st.lines.push({ itemId: '', qty: '', price: '' }); return draw(); }
      if (e.target.closest('[data-newitem]')) {
        read();
        return openItem(null, it => {
          const empty = st.lines.find(l => !l.itemId);
          if (empty) empty.itemId = it.id; else st.lines.push({ itemId: it.id, qty: '', price: '' });
          openBuy(st);
        });
      }
      if (e.target.closest('[data-del]')) {
        if (await ask('Xoá lần nhập hàng này? Kho và nợ đại lý sẽ tính lại.')) { const p0 = byId('purchases', st.p.id); await removePhotos(p0.photoIds); await deletePurchase(p0); closeSheet(); toast('Đã xoá'); }
        return;
      }
      if (!e.target.closest('[data-save]')) return;
      read();
      const lines = st.lines.filter(l => l.itemId || toNum(l.qty) || toMoney(l.price));
      if (!lines.length) return toast('Thêm ít nhất một món');
      if (lines.some(l => !l.itemId)) return toast('Chọn mặt hàng cho từng món');
      if (lines.some(l => toNum(l.qty) <= 0)) return toast('Nhập số lượng cho từng món');
      if (st.p.dealerId === '_new') {
        const name = st.newDealer.trim();
        if (!name) return toast('Nhập tên đại lý mới');
        const d = await save('dealers', { id: uid(), name, phone: '', note: '' });
        st.p.dealerId = d.id;
      }
      const clean = lines.map(l => ({ itemId: l.itemId, qty: toNum(l.qty), price: toMoney(l.price) }));
      const t = sum(clean, l => l.price);
      const p = { ...st.p };
      p.paidNow = !p.dealerId || st.pay === 'du' ? t : st.pay === 'chiu' ? 0 : Math.min(toMoney(p.paidNow), t);
      p.photoIds = await st.pk.commit({ purchaseId: p.id });
      await savePurchase(p, clean);
      if (p.dealerId) await setSettings({ lastDealer: p.dealerId });
      closeSheet();
      toast(p.dealerId && t > p.paidNow ? `Đã nhập kho, nợ đại lý thêm ${money(t - p.paidNow)}` : 'Đã nhập kho');
    };
  }
  draw();
}

function openDetail(it) {
  const moves = S.moves.filter(m => m.itemId === it.id).sort((a, b) => b.date.localeCompare(a.date));
  const label = m => m.kind === 'use' ? (() => { const s = byId('shifts', m.shiftId); return s ? 'Dùng: ' + taskName(s.type) : 'Dùng'; })()
    : m.kind === 'buy' ? (() => { const p = m.purchaseId && byId('purchases', m.purchaseId); const d = p && byId('dealers', p.dealerId); return d ? 'Nhập của ' + d.name : 'Nhập'; })()
    : m.kind === 'open' ? 'Tồn đầu' : 'Kiểm kho';
  const b = sheet(it.name, `
    ${(it.photoIds || []).length ? `<div class="photos big">${it.photoIds.map(id => `<button type="button" class="ph" data-full="${esc(id)}" aria-label="Xem ảnh lớn">${thumb(id)}</button>`).join('')}</div>` : '<p class="note">Chưa có ảnh. Bấm "Sửa" để chụp nhãn sản phẩm.</p>'}
    <div class="g2">
      <div><p class="muted small">Còn trong kho</p><p class="big-num">${num(itemQty(it.id))} <span class="small">${esc(it.unit)}</span></p></div>
      <div><p class="muted small">Giá bình quân trong kho</p><p><b>${money(itemAvg(it.id))}</b>/${esc(it.unit)}</p></div>
    </div>
    <div class="row"><button class="btn pri sm" data-buy>Nhập thêm</button><button class="btn sm" data-count>Kiểm kho</button><button class="btn sm" data-edit>Sửa</button></div>
    <h3>Lịch sử</h3>
    ${moves.length ? `<ul class="list">${moves.map(m => `<li${m.purchaseId ? ` class="tap" data-purchase="${m.purchaseId}"` : ''}><div class="main"><b>${esc(label(m))}</b><span class="small muted">${fmtDate(m.date)}${m.note ? ' · ' + esc(m.note) : ''}</span></div><span class="end ${m.qty < 0 ? 'bad' : 'good'}">${m.qty > 0 ? '+' : ''}${num(m.qty)}${m.price ? '<br><span class="small muted">' + money(m.price) + '</span>' : ''}</span>${m.kind !== 'use' && !m.purchaseId ? `<button class="icon" data-rmmove="${m.id}" aria-label="Xoá dòng này">✕</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Chưa có.</p>'}`);
  fillThumbs(b);
  b.onclick = async e => {
    const fu = e.target.closest('[data-full]');
    if (fu) return showPhoto(fu.dataset.full, it.name, () => openDetail(byId('items', it.id)));
    if (e.target.closest('[data-buy]')) return openBuy(it.id);
    if (e.target.closest('[data-edit]')) return openItem(it);
    if (e.target.closest('[data-count]')) return openCount(it);
    const pu = e.target.closest('[data-purchase]');
    if (pu && byId('purchases', pu.dataset.purchase)) return openBuy(byId('purchases', pu.dataset.purchase));
    const r = e.target.closest('[data-rmmove]');
    if (r && await ask('Xoá dòng nhập kho này?')) { await remove('moves', r.dataset.rmmove); openDetail(it); }
  };
}

async function showPhoto(id, title, back) {
  const u = await photoUrl(id);
  const b = sheet(title, `${u ? `<img class="full-photo" src="${u}" alt="Ảnh ${esc(title)}">` : '<p class="muted">Không còn ảnh trên máy này.</p>'}
    <div class="sh-foot"><button class="btn" data-back>Quay lại</button></div>`);
  b.onclick = e => { if (e.target.closest('[data-back]')) back(); };
}

function openCount(it) {
  const cur = itemQty(it.id);
  const b = sheet('Kiểm kho: ' + it.name, `
    <p>Sổ đang ghi còn <b>${num(cur)} ${esc(it.unit)}</b>. Đếm thực tế được bao nhiêu?</p>
    <label><span>Thực tế (${esc(it.unit)})</span><input id="c-q" inputmode="decimal" value="${esc(numIn(cur))}"></label>
    <label><span>Ghi chú</span><input id="c-note" placeholder="VD: rơi vãi, cho mượn"></label>
    <div class="sh-foot"><button class="btn pri" data-save>Cập nhật</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-save]')) return;
    const d = toNum(b.querySelector('#c-q').value) - cur;
    if (d) await save('moves', { id: uid(), itemId: it.id, date: today(), qty: Math.round(d * 1000) / 1000, price: 0, kind: 'adjust', note: b.querySelector('#c-note').value.trim() });
    closeSheet(); toast('Đã cập nhật kho');
  };
}
