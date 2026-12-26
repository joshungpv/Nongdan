// Nhân công: tiền công, đã trả, còn nợ
import { S, byId, sorted, save, remove, earned, paid, owed, owedTotal, laborBook, taskName } from '../store.js';
import { esc, uid, today, fmtDate, num, numIn, money, toMoney, sum, sameName } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { openShift } from './shiftForm.js';
import { twins, mergeWorkers } from '../workerMerge.js';

// Ghi chú lần trả: bỏ chữ "Đã trả" lặp lại (bản cũ ghi "Đã trả (nhập từ file)")
const payNote = n => String(n || '').replace(/^Đã trả\s*/i, '').replace(/^\((.*)\)$/, '$1').trim();

// Giá công lấy từ các ca đã ghi (đúng tiền thật), chưa có ca thì dùng giá mặc định của người
function rateOf(rows, def, unit) {
  const rates = [...new Set(rows.map(l => +l.rate || 0).filter(Boolean))].sort((a, b) => a - b);
  if (!rates.length) return +def ? ` · giá ${money(def)}/${unit}` : '';
  const r = rates.length === 1 ? money(rates[0]) : `${money(rates[0]).replace(' đ', '')}–${money(rates[rates.length - 1])}`;
  return ` · giá ${r}/${unit} · ${money(sum(rows, l => l.amount))}`;
}

export const title = 'Nhân công';

export function render(root) {
  const book = laborBook();
  const list = sorted('workers').sort((a, b) => book.owed(b.id) - book.owed(a.id));
  root.innerHTML = `
  <div class="head"><h1>Nhân công</h1><button class="btn pri" data-new>+ Công nhân</button></div>
  ${twins().map(g => `<article class="card" style="margin-bottom:14px"><p><b>Có ${g.length} người cùng tên ${esc(g[0].name.trim())}.</b> Thường do hai máy cùng thêm người này lúc một máy mất sóng. Nếu là một người thì gộp lại để công và tiền nợ về một chỗ.</p>
    <p class="row"><button class="btn sm" data-merge="${esc(g[0].id)}">Gộp ${esc(g[0].name.trim())}</button></p></article>`).join('')}
  <article class="card" style="margin-bottom:14px"><p class="muted">Tổng còn nợ công</p><p class="big-num ${owedTotal() > 0 ? 'bad' : ''}">${money(owedTotal())}</p></article>
  ${list.length ? `<ul class="list">${list.map(w => {
    const o = book.owed(w.id);
    const mine = book.rows(w.id);
    const cong = sum(mine.filter(l => l.by !== 'kg'), l => l.cong), kg = sum(mine.filter(l => l.by === 'kg'), l => l.cong);
    const cRows = mine.filter(l => l.by !== 'kg'), kRows = mine.filter(l => l.by === 'kg');
    const what = [cong || !kg ? `${num(cong)} công${rateOf(cRows, w.rate, 'công')}` : '', kg ? `${num(kg)} kg hái${rateOf(kRows, w.rateKg, 'kg')}` : ''].filter(Boolean).join(' · ');
    return `<li class="tap" data-w="${w.id}"><div class="main"><b>${esc(w.name)}</b><span class="small muted">${what}${w.phone ? ' · ' + esc(w.phone) : ''}</span></div>
      <span class="end">${o > 0 ? `<b class="bad">Nợ ${money(o)}</b>` : o < 0 ? `<span class="good">Ứng trước ${money(-o)}</span>` : '<span class="muted">Đã trả đủ</span>'}</span></li>`;
  }).join('')}</ul>` : '<p class="empty">Chưa có công nhân. Thêm người làm để tính tiền công trong từng ca.</p>'}`;
  root.onclick = async e => {
    if (e.target.closest('[data-new]')) return openWorker();
    const m = e.target.closest('[data-merge]');
    if (m) {
      const g = twins().find(x => x.some(w => w.id === m.dataset.merge));
      if (!g) return;
      const name = g[0].name.trim();
      if (!await ask(`Gộp ${g.length} người tên ${name} thành một? Công trong các ca, tiền đã trả và việc theo trụ của họ cộng về một người. Hai người khác nhau mà trùng tên thì đừng gộp, sửa tên một người cho khác đi.`, 'Gộp', false)) return;
      await mergeWorkers(g); toast(`Đã gộp ${name}`); return;
    }
    const w = e.target.closest('[data-w]');
    if (w) openDetail(byId('workers', w.dataset.w));
  };
}

function openWorker(wk) {
  const isNew = !wk;
  const w = wk ? { ...wk } : { id: uid(), name: '', phone: '', rate: '', rateKg: '' };
  const b = sheet(isNew ? 'Công nhân mới' : 'Sửa công nhân', `
    <label><span>Tên</span><input id="w-name" value="${esc(w.name)}" placeholder="VD: Anh Tư"></label>
    <div class="g2">
      <label><span>Giá một công (đ)</span><input data-money id="w-rate" inputmode="numeric" value="${esc(numIn(w.rate))}" placeholder="VD: 300.000"></label>
      <label><span>Giá mỗi ký hái (đ)</span><input data-money id="w-ratekg" inputmode="numeric" value="${esc(numIn(w.rateKg))}" placeholder="VD: 2.000"></label>
      <label><span>Số điện thoại</span><input id="w-phone" inputmode="tel" value="${esc(w.phone)}"></label>
    </div>
    <div class="sh-foot">${isNew ? '' : '<button class="btn danger" data-del>Xoá</button>'}<button class="btn pri" data-save>Lưu</button></div>`);
  b.onclick = async e => {
    if (e.target.closest('[data-save]')) {
      w.name = b.querySelector('#w-name').value.trim();
      if (!w.name) return toast('Nhập tên');
      const twin = S.workers.find(x => x.id !== w.id && sameName(x.name, w.name));
      if (twin && !await ask(`Đã có ${twin.name} trong Nhân công. Thêm một người nữa cùng tên? Nên ghi thêm cho dễ phân biệt, VD "${twin.name} (xóm trên)".`, 'Vẫn thêm', false)) return;
      w.rate = toMoney(b.querySelector('#w-rate').value);
      w.rateKg = toMoney(b.querySelector('#w-ratekg').value);
      w.phone = b.querySelector('#w-phone').value.trim();
      await save('workers', w); closeSheet(); toast('Đã lưu');
    }
    if (e.target.closest('[data-del]')) {
      if (S.shifts.some(s => (s.labor || []).some(l => l.workerId === w.id)) || S.payments.some(p => p.workerId === w.id)) return toast('Người này đã có công hoặc tiền trả nên không xoá được');
      if (await ask(`Xoá ${w.name}?`)) { await remove('workers', w.id); closeSheet(); toast('Đã xoá'); }
    }
  };
}

function openDetail(w) {
  const rows = [
    ...S.shifts.flatMap(s => (s.labor || []).filter(l => l.workerId === w.id).map(l => ({ date: s.date, text: `${taskName(s.type)} · ${(s.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'Cả vườn'} · ${num(l.cong)} ${l.by === 'kg' ? 'kg hái' : 'công'}`, amt: l.amount, shift: s.id }))),
    ...S.payments.filter(p => p.workerId === w.id).map(p => ({ date: p.date, text: 'Đã trả' + (payNote(p.note) ? ' · ' + payNote(p.note) : ''), amt: -p.amount, pay: p.id }))
  ].sort((a, b) => b.date.localeCompare(a.date));
  const o = owed(w.id);
  const b = sheet(w.name, `
    <div class="g2">
      <div><p class="muted small">Tiền công</p><p><b>${money(earned(w.id))}</b></p></div>
      <div><p class="muted small">Đã trả</p><p><b>${money(paid(w.id))}</b></p></div>
      <div class="wide"><p class="muted small">Còn nợ</p><p class="big-num ${o > 0 ? 'bad' : ''}">${money(o)}</p></div>
    </div>
    <div class="row"><button class="btn pri sm" data-pay>Trả tiền</button><button class="btn sm" data-edit>Sửa thông tin</button></div>
    <h3>Lịch sử</h3>
    ${rows.length ? `<ul class="list">${rows.map(r => `<li${r.shift ? ` class="tap" data-shift="${r.shift}"` : ''}><div class="main"><b>${esc(r.text)}</b><span class="small muted">${fmtDate(r.date)}</span></div><span class="end ${r.amt < 0 ? 'good' : ''}">${r.amt < 0 ? '−' : '+'}${money(Math.abs(r.amt))}</span>${r.pay ? `<button class="icon" data-rmpay="${r.pay}" aria-label="Xoá lần trả này">✕</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Chưa có.</p>'}`);
  b.onclick = async e => {
    if (e.target.closest('[data-pay]')) return openPay(w);
    if (e.target.closest('[data-edit]')) return openWorker(w);
    const rp = e.target.closest('[data-rmpay]');
    if (rp) { if (await ask('Xoá lần trả tiền này?')) { await remove('payments', rp.dataset.rmpay); openDetail(w); } return; }
    const s = e.target.closest('[data-shift]');
    if (s) openShift(byId('shifts', s.dataset.shift));
  };
}

function openPay(w) {
  const o = Math.max(0, owed(w.id));
  const b = sheet('Trả tiền cho ' + w.name, `
    <div class="g2">
      <label><span>Số tiền (đ)</span><input data-money id="p-amt" inputmode="numeric" value="${numIn(o)}"></label>
      <label><span>Ngày</span><input id="p-date" type="date" value="${today()}"></label>
    </div>
    <label><span>Ghi chú</span><input id="p-note" placeholder="VD: trả tiền mặt, ứng trước"></label>
    <div class="sh-foot"><button class="btn pri" data-save>Ghi đã trả</button></div>`);
  b.onclick = async e => {
    if (!e.target.closest('[data-save]')) return;
    const amt = toMoney(b.querySelector('#p-amt').value);
    if (amt <= 0) return toast('Nhập số tiền');
    await save('payments', { id: uid(), workerId: w.id, amount: amt, date: b.querySelector('#p-date').value || today(), note: b.querySelector('#p-note').value.trim() });
    closeSheet(); toast(`Đã ghi trả ${money(amt)}`);
  };
}
