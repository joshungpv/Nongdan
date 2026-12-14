// Kho phân thuốc, vật tư
import { S, KINDS, byId, sorted, save, remove, itemQty, itemAvg, isLow, taskName } from '../store.js';
import { esc, uid, today, fmtDate, num, money, toNum, toMoney, sum } from '../util.js';
import { sheet, closeSheet, ask, toast, opt, chip } from '../ui.js';

export const title = 'Kho';
let kind = '';

export function render(root) {
  const items = sorted('items').filter(i => !kind || i.kind === kind).sort((a, b) => isLow(b) - isLow(a));
  const value = sum(S.items, i => Math.max(0, itemQty(i.id)) * itemAvg(i.id));
  root.innerHTML = `
  <div class="head"><h1>Kho</h1><button class="btn" data-newitem>+ Mặt hàng</button><button class="btn pri" data-buy>+ Nhập hàng</button></div>
  <p class="sub">Hàng trong kho đang đáng khoảng <b>${money(value)}</b> (tính theo giá nhập trung bình).</p>
  <div class="chips" style="margin:12px 0">${chip('data-kind', '', 'Tất cả', !kind)}${Object.entries(KINDS).map(([k, n]) => chip('data-kind', k, n, kind === k)).join('')}</div>
  ${items.length ? `<ul class="list">${items.map(i => {
    const q = itemQty(i.id);
    return `<li class="tap" data-item="${i.id}"><div class="main"><b>${esc(i.name)}</b><span class="small muted">${KINDS[i.kind] || ''} · ${money(itemAvg(i.id))}/${esc(i.unit)}</span></div>
      <span class="end">${isLow(i) ? `<span class="badge low">Còn ${num(q)} ${esc(i.unit)}</span>` : `<b>${num(q)}</b> ${esc(i.unit)}`}</span></li>`;
  }).join('')}</ul>` : '<p class="empty">Kho trống. Bấm "Nhập hàng" để ghi phân thuốc, vật tư mua về.</p>'}`;

  root.onclick = e => {
    const k = e.target.closest('[data-kind]');
    if (k) { kind = k.dataset.kind; return render(root); }
    if (e.target.closest('[data-buy]')) return openBuy();
    if (e.target.closest('[data-newitem]')) return openItem();
    const it = e.target.closest('[data-item]');
    if (it) openDetail(byId('items', it.dataset.item));
  };
}

export function openItem(item) {
  const isNew = !item;
  const it = item ? { ...item } : { id: uid(), name: '', kind: 'phan', unit: 'kg', min: '' };
  const b = sheet(isNew ? 'Mặt hàng mới' : 'Sửa mặt hàng', `
    <label><span>Tên</span><input id="i-name" value="${esc(it.name)}" placeholder="VD: NPK 16-16-8"></label>
    <div class="g2">
      <label><span>Loại</span><select id="i-kind">${Object.entries(KINDS).map(([k, n]) => opt(k, n, it.kind)).join('')}</select></label>
      <label><span>Đơn vị</span><input id="i-unit" value="${esc(it.unit)}" list="units" placeholder="kg, lít, chai, bao"></label>
      <label><span>Báo khi còn dưới</span><input id="i-min" inputmode="decimal" value="${esc(it.min)}" placeholder="VD: 50"></label>
    </div>
    <datalist id="units"><option>kg</option><option>bao</option><option>lít</option><option>chai</option><option>gói</option><option>cuộn</option><option>cái</option></datalist>
    ${isNew ? `<div class="g2"><label><span>Tồn đầu (số lượng)</span><input id="i-q0" inputmode="decimal" placeholder="0"></label><label><span>Giá trị tồn đầu (đ)</span><input id="i-p0" inputmode="numeric" placeholder="0"></label></div>` : ''}
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-save]')) {
      it.name = b.querySelector('#i-name').value.trim();
      if (!it.name) return toast('Nhập tên mặt hàng');
      it.kind = b.querySelector('#i-kind').value;
      it.unit = b.querySelector('#i-unit').value.trim() || 'kg';
      it.min = toNum(b.querySelector('#i-min').value);
      await save('items', it);
      if (isNew) {
        const q0 = toNum(b.querySelector('#i-q0').value), p0 = toMoney(b.querySelector('#i-p0').value);
        if (q0) await save('moves', { id: uid(), itemId: it.id, date: today(), qty: q0, price: p0, kind: 'open', note: 'Tồn đầu' });
      }
      closeSheet(); toast('Đã lưu');
    }
    if (e.target.closest('[data-del]')) {
      const used = S.shifts.some(s => (s.materials || []).some(l => l.itemId === it.id));
      if (used) return toast('Mặt hàng đã dùng trong ca làm nên không xoá được');
      if (await ask(`Xoá "${it.name}" và lịch sử nhập kho của nó?`)) {
        for (const m of S.moves.filter(m => m.itemId === it.id)) await remove('moves', m.id);
        await remove('items', it.id); closeSheet(); toast('Đã xoá');
      }
    }
  };
}

export function openBuy(itemId = '') {
  if (!S.items.length) return openItem();
  const b = sheet('Nhập hàng', `
    <label><span>Mặt hàng</span><select id="b-item">${sorted('items').map(i => opt(i.id, `${i.name} (${i.unit})`, itemId)).join('')}</select></label>
    <div class="g2">
      <label><span>Số lượng</span><input id="b-qty" inputmode="decimal" placeholder="VD: 10"></label>
      <label><span>Thành tiền (đ)</span><input id="b-price" inputmode="numeric" placeholder="Tổng số tiền"></label>
      <label><span>Ngày</span><input id="b-date" type="date" value="${today()}"></label>
    </div>
    <label><span>Mua ở đâu, ghi chú</span><input id="b-note"></label>
    <p class="note" id="b-unit"></p>
    <p class="note">Mặt hàng chưa có? <button class="btn sm ghost" data-newitem>Thêm mặt hàng mới</button></p>
    <div class="sh-foot"><button class="btn pri" data-save>Nhập kho</button></div>`);
  const upd = () => {
    const q = toNum(b.querySelector('#b-qty').value), p = toMoney(b.querySelector('#b-price').value);
    const it = byId('items', b.querySelector('#b-item').value);
    b.querySelector('#b-unit').textContent = q && p ? `Đơn giá ${money(p / q)}/${it?.unit || ''}` : '';
  };
  b.oninput = upd;
  b.onclick = async e => {
    if (e.target.closest('[data-newitem]')) return openItem();
    if (!e.target.closest('[data-save]')) return;
    const q = toNum(b.querySelector('#b-qty').value);
    if (q <= 0) return toast('Nhập số lượng');
    await save('moves', { id: uid(), itemId: b.querySelector('#b-item').value, date: b.querySelector('#b-date').value || today(), qty: q, price: toMoney(b.querySelector('#b-price').value), kind: 'buy', note: b.querySelector('#b-note').value.trim() });
    closeSheet(); toast('Đã nhập kho');
  };
}

function openDetail(it) {
  const moves = S.moves.filter(m => m.itemId === it.id).sort((a, b) => b.date.localeCompare(a.date));
  const label = m => m.kind === 'use' ? (() => { const s = byId('shifts', m.shiftId); return s ? 'Dùng: ' + taskName(s.type) : 'Dùng'; })()
    : m.kind === 'buy' ? 'Nhập' : m.kind === 'open' ? 'Tồn đầu' : 'Kiểm kho';
  const b = sheet(it.name, `
    <div class="g2">
      <div><p class="muted small">Còn trong kho</p><p class="big-num">${num(itemQty(it.id))} <span class="small">${esc(it.unit)}</span></p></div>
      <div><p class="muted small">Giá nhập trung bình</p><p><b>${money(itemAvg(it.id))}</b>/${esc(it.unit)}</p></div>
    </div>
    <div class="row"><button class="btn pri sm" data-buy>Nhập thêm</button><button class="btn sm" data-count>Kiểm kho</button><button class="btn sm" data-edit>Sửa</button></div>
    <h3>Lịch sử</h3>
    ${moves.length ? `<ul class="list">${moves.map(m => `<li><div class="main"><b>${esc(label(m))}</b><span class="small muted">${fmtDate(m.date)}${m.note ? ' · ' + esc(m.note) : ''}</span></div><span class="end ${m.qty < 0 ? 'bad' : 'good'}">${m.qty > 0 ? '+' : ''}${num(m.qty)}${m.price ? '<br><span class="small muted">' + money(m.price) + '</span>' : ''}</span>${m.kind !== 'use' ? `<button class="icon" data-rmmove="${m.id}" aria-label="Xoá dòng này">✕</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Chưa có.</p>'}`);
  b.onclick = async e => {
    if (e.target.closest('[data-buy]')) return openBuy(it.id);
    if (e.target.closest('[data-edit]')) return openItem(it);
    if (e.target.closest('[data-count]')) return openCount(it);
    const r = e.target.closest('[data-rmmove]');
    if (r && await ask('Xoá dòng nhập kho này?')) { await remove('moves', r.dataset.rmmove); openDetail(it); }
  };
}

function openCount(it) {
  const cur = itemQty(it.id);
  const b = sheet('Kiểm kho: ' + it.name, `
    <p>Sổ đang ghi còn <b>${num(cur)} ${esc(it.unit)}</b>. Đếm thực tế được bao nhiêu?</p>
    <label><span>Thực tế (${esc(it.unit)})</span><input id="c-q" inputmode="decimal" value="${esc(cur)}"></label>
    <label><span>Ghi chú</span><input id="c-note" placeholder="VD: rơi vãi, cho mượn"></label>
    <div class="sh-foot"><button class="btn pri" data-save>Cập nhật</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-save]')) return;
    const d = toNum(b.querySelector('#c-q').value) - cur;
    if (d) await save('moves', { id: uid(), itemId: it.id, date: today(), qty: Math.round(d * 1000) / 1000, price: 0, kind: 'adjust', note: b.querySelector('#c-note').value.trim() });
    closeSheet(); toast('Đã cập nhật kho');
  };
}
