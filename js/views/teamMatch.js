// Nhóm: món nhà mình ghi khác tên hay khác đơn vị với các nhà khác (VD "Phân NPK 16-16-8" theo bao, nhóm ghi
// "NPK 16-16-8" theo kg) thì không gộp được giá. Gợi ý gửi cho nhóm với tên của nhóm, đổi bao ra kg.
// Dùng thử 29/12/2026 (tổ 5 nhà): chú Ba không so được giá NPK với 4 nhà kia mà app không nói vì sao.
import { byId, save } from '../store.js';
import { esc, money, num, toNum } from '../util.js';
import { sheet, closeSheet, toast } from '../ui.js';
import { buildPrices } from '../team.js';

const norm = s => String(s || '').toLocaleLowerCase('vi').normalize('NFC').replace(/\s+/g, ' ').trim();
// Bỏ chữ "phân", "thuốc" ở đầu và mọi dấu cách, gạch: "Phân NPK 16-16-8" và "NPK 16 16 8" là một
const loose = s => norm(s).replace(/^(phân bón|phân|thuốc)\s+/u, '').replace(/[^\p{L}\p{N}]/gu, '');
const key = (mon, dvt) => norm(mon) + '|' + norm(dvt);

/** Món nhà mình chưa có trong số liệu nhóm mà nhóm có món gần giống tên */
export function nearMatches(sm) {
  const group = sm?.gia || [];
  const shown = new Set(group.map(g => key(g.mon, g.dvt)));
  const out = [];
  for (const r of buildPrices()) {
    if (shown.has(key(r.mon, r.dvt))) continue;
    const g = group.find(x => loose(x.mon) === loose(r.mon));
    if (g) out.push({ itemId: r.itemId, mine: r, group: g });
  }
  return out;
}

export function matchCard(sm) {
  const list = nearMatches(sm);
  if (!list.length) return '';
  return `<article class="card"><h3>Món nhà mình chưa so được</h3>
    <p class="note">Nhóm gộp giá theo đúng tên và đơn vị. Món dưới đây ghi khác các nhà khác nên chưa được so.</p>
    <ul class="list">${list.map(m => `<li><div class="main"><b>${esc(m.mine.mon)}</b> <span class="small muted">(${esc(m.mine.dvt)})</span><span class="small">Giống "${esc(m.group.mon)}" (${esc(m.group.dvt)}) của nhóm</span></div><button class="btn sm" data-tmatch="${esc(m.itemId)}">Gộp</button></li>`).join('')}</ul>
  </article>`;
}

/** Hộp gộp: gửi cho nhóm với tên của nhóm, khác đơn vị thì hỏi một đơn vị nhà mình bằng bao nhiêu đơn vị của nhóm */
export function openMatch(sm, itemId) {
  const m = nearMatches(sm).find(x => x.itemId === itemId);
  const it = byId('items', itemId);
  if (!m || !it) return;
  const diff = norm(m.mine.dvt) !== norm(m.group.dvt);
  const b = sheet('Gộp với món của nhóm', `
    <p>Trong Kho vẫn giữ tên "${esc(it.name)}". Chỉ khi gửi cho nhóm, app gửi với tên <b>${esc(m.group.mon)}</b>${diff ? `, tính theo ${esc(m.group.dvt)}` : ''}.</p>
    ${diff ? `<label><span>1 ${esc(it.unit)} bằng bao nhiêu ${esc(m.group.dvt)}?</span><input id="tm-so" inputmode="decimal" placeholder="VD: 50"></label><p class="small muted" id="tm-pre"></p>` : ''}
    <div class="sh-foot"><button class="btn pri" data-tmsave>Gộp</button></div>`);
  const pre = () => { const so = toNum(b.querySelector('#tm-so')?.value); const el = b.querySelector('#tm-pre'); if (el) el.textContent = so > 0 ? `Giá nhà mình: ${money(Math.round(m.mine.gia / so))}/${m.group.dvt} (nhóm: giá giữa ${money(m.group.giua)}/${m.group.dvt})` : ''; };
  b.oninput = pre;
  b.onclick = async e => {
    if (!e.target.closest('[data-tmsave]')) return;
    const so = diff ? toNum(b.querySelector('#tm-so').value) : 0;
    if (diff && !(so > 0)) return toast(`Nhập 1 ${it.unit} bằng bao nhiêu ${m.group.dvt}`);
    await save('items', { ...it, tenNhom: m.group.mon, quyDoi: diff ? { dvt: m.group.dvt, so } : null });
    closeSheet();
    toast(`Đã gộp${diff ? `, 1 ${it.unit} = ${num(so)} ${m.group.dvt}` : ''}. Bấm Gửi số liệu nhà mình để gửi lại cho nhóm.`);
  };
}
