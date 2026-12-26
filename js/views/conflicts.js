// Hai máy sửa cùng một mục: máy gửi sau thắng, bản của máy kia máy chủ cất 30 ngày.
// Hộp này cho bà con xem bản của máy kia khác ở đâu, rồi chọn giữ bản hiện tại hay lấy lại bản kia.
import { S, byId, save, remove, saveShift, taskName } from '../store.js';
import { esc, fmtDate, money, num } from '../util.js';
import { sheet, closeSheet, toast } from '../ui.js';
import * as cloud from '../cloud.js';
import { recName } from '../recName.js';

const LABEL = {
  date: 'Ngày', type: 'Việc', note: 'Ghi chú', plotIds: 'Lô', materials: 'Vật tư', labor: 'Nhân công', other: 'Chi phí khác',
  otherNote: 'Chi cho việc gì', weather: 'Thời tiết', name: 'Tên', trees: 'Số cây, trụ', crop: 'Cây trồng', area: 'Diện tích',
  qty: 'Số ký', price: 'Giá', product: 'Nông sản', buyer: 'Người mua', title: 'Tên việc', unit: 'Đơn vị', rate: 'Tiền công', by: 'Ghi ở máy'
};
const SKIP = new Set(['id', 'updatedAt', 'createdAt', 'photoIds', 'cost', 'seasonId']);

function show(key, v) {
  if (v == null || v === '') return '(trống)';
  if (key === 'plotIds') return (v || []).map(id => byId('plots', id)?.name || '?').join(', ') || 'Cả vườn';
  if (key === 'type') return taskName(v);
  if (key === 'date') return fmtDate(v);
  if (key === 'materials') return (v || []).map(l => `${byId('items', l.itemId)?.name || '?'} ${num(+l.qty)}`).join(', ') || '(không có)';
  if (key === 'labor') return (v || []).map(l => `${byId('workers', l.workerId)?.name || l.newName || '?'} ${num(+l.cong)} ${l.by === 'kg' ? 'kg' : 'công'}`).join(', ') || '(không có)';
  if (['other', 'price', 'rate'].includes(key)) return money(+v);
  return typeof v === 'object' ? JSON.stringify(v).slice(0, 80) : String(v);
}

/** Danh sách mục vừa bị ghi đè; bấm một mục để xem */
export function openLost() {
  const list = cloud.lostList();
  const b = sheet('Mục bị hai máy sửa cùng lúc', `
    <p class="small">Hai máy sửa cùng một chỗ thì máy gửi sau được giữ. Bản bị thay máy chủ còn cất 30 ngày, bấm từng mục để xem và lấy lại nếu cần.</p>
    ${list.length ? `<ul class="list">${list.map(x => `<li class="tap" data-lost="${esc(x.store)}|${esc(x.id)}"><div class="main"><b>${esc(nameOf(x.store, x.id))}</b><span class="small muted">${new Date(x.at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span></div><span class="btn sm">Xem</span></li>`).join('')}</ul>` : '<p class="muted">Không còn mục nào.</p>'}`);
  b.onclick = e => {
    const li = e.target.closest('[data-lost]');
    if (li) { const [store, id] = li.dataset.lost.split('|'); openOne(store, id); }
  };
}

const cur = (store, id) => store === 'meta' ? null : (S[store] || []).find(x => x.id === id) || null;
const nameOf = (store, id) => { const n = recName(store, cur(store, id)); return n[0].toUpperCase() + n.slice(1); };

async function openOne(store, id) {
  // mine: bản của máy này (gửi trước) bị máy khác sửa đè; còn lại là máy này vừa ghi đè bản của máy kia
  const lost = cloud.lostList().find(x => x.store === store && x.id === id), mine = !!lost?.mine;
  const L = mine ? { now: 'Đang dùng (máy kia sửa)', old: 'Bản của máy này', take: 'Lấy lại bản của máy này', who: 'máy này' } : { now: 'Đang dùng', old: 'Máy kia', take: 'Lấy lại bản của máy kia', who: 'máy kia' };
  let v;
  try { const all = await cloud.history(store, id); v = (mine && all.find(x => x.rev === lost.rev)) || all[0]; } catch (x) { return toast(x.message); }
  const now = cur(store, id);
  const b = sheet(nameOf(store, id), `<p class="muted">Đang lấy bản của ${L.who}…</p>`);
  if (!v) { b.innerHTML = `<p>Máy chủ không còn bản của ${L.who} (quá 30 ngày).</p><div class="row"><button class="btn pri" data-keep>Bỏ khỏi danh sách</button></div>`; }
  else if (store === 'meta') { b.innerHTML = '<p>Tên vườn, cài đặt chung đã được giữ theo máy này.</p><div class="row"><button class="btn pri" data-keep>Bỏ khỏi danh sách</button></div>'; }
  else if (v.deleted) {
    b.innerHTML = `<p>Máy kia đã <b>xoá</b> mục này, máy này lại sửa nên mục vẫn còn.</p>
      <div class="col-btns"><button class="btn pri wide" data-keep>Giữ mục này</button><button class="btn danger wide" data-del>Xoá theo máy kia</button></div>`;
  } else {
    const keys = [...new Set([...Object.keys(v.data || {}), ...Object.keys(now || {})])].filter(k => !SKIP.has(k) && JSON.stringify(v.data?.[k] ?? null) !== JSON.stringify(now?.[k] ?? null));
    b.innerHTML = `<p class="small">${mine ? 'Máy khác vừa sửa đè lên bản máy này đã gửi. Chỗ khác nhau:' : 'Chỗ khác nhau giữa bản đang dùng (máy này) và bản của máy kia:'}</p>
      ${keys.length ? `<ul class="list compact">${keys.map(k => `<li><div class="main"><b>${esc(LABEL[k] || k)}</b><span class="small">${L.now}: ${esc(show(k, now?.[k]))}</span><span class="small">${L.old}: ${esc(show(k, v.data[k]))}</span></div></li>`).join('')}</ul>` : '<p class="muted">Hai bản giống nhau.</p>'}
      <div class="col-btns"><button class="btn pri wide" data-keep>Giữ bản đang dùng</button>${keys.length ? `<button class="btn wide" data-take>${L.take}</button>` : ''}</div>`;
  }
  b.onclick = async e => {
    if (e.target.closest('[data-keep]')) { await cloud.dismissLost(store, id); closeSheet(); return toast('Đã giữ bản đang dùng'); }
    if (e.target.closest('[data-take]')) {
      const rec = { ...v.data };
      if (store === 'shifts') await saveShift(rec); else await save(store, rec);
      await cloud.dismissLost(store, id); closeSheet();
      return toast(`Đã lấy lại bản của ${L.who}, sẽ gửi lên tài khoản`);
    }
    if (e.target.closest('[data-del]')) { await remove(store, id); await cloud.dismissLost(store, id); closeSheet(); return toast('Đã xoá theo máy kia'); }
  };
}
