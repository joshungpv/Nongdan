// Thu hoạch và bán: sản lượng, tiền bán, người mua còn nợ, lời lỗ mỗi vụ
import { S, byId, sorted, currentSeason } from '../store.js';
import { esc, fmtDate, fmtDay, num, money, moneyShort } from '../util.js';
import { seasonReport, buyersOwing, inStock, saleTotal, saleOwing } from '../sales.js';
import { openHarvest, openSale, openReceive, openSaleRow } from './harvestForms.js';
import { openSeason } from './settings.js';

export const title = 'Thu hoạch & bán';
const st = { season: '' };

function row(s, owing) {
  if (s.kind === 'thu') {
    const plots = (s.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'Cả vườn';
    return `<li class="tap" data-row="${s.id}"><div class="main"><b>Thu ${num(s.qty)} kg ${esc(s.product)}</b><span class="small muted">${fmtDay(s.date)} · ${esc(plots)}${s.note ? ' · ' + esc(s.note) : ''}</span></div></li>`;
  }
  if (s.kind === 'ban') {
    const rest = owing[s.id] || 0;
    return `<li class="tap" data-row="${s.id}"><div class="main"><b>Bán ${num(s.qty)} kg ${esc(s.product)}</b><span class="small muted">${fmtDay(s.date)} · ${money(s.price)}/kg${s.buyer ? ' · ' + esc(s.buyer) : ''}${rest > 0 ? ` · <span class="bad">còn thiếu ${money(rest)}</span>` : ''}</span></div><span class="end"><b>${money(saleTotal(s))}</b></span></li>`;
  }
  return `<li class="tap" data-row="${s.id}"><div class="main"><b>${esc(s.buyer)} trả thêm</b><span class="small muted">${fmtDay(s.date)}${s.note ? ' · ' + esc(s.note) : ''}</span></div><span class="end">${money(s.amount)}</span></li>`;
}

const perKg = g => g.main && g.costPerKg ? `<p class="small">Làm ra mỗi ký ${esc(g.main.product)} tốn khoảng <b>${money(g.costPerKg)}</b>${g.main.avgPrice ? `, bán trung bình <b>${money(g.main.avgPrice)}</b>` : ''}${r2(g)}.</p>` : '';
const r2 = g => g.name ? ` (chi phí các lô ${esc(g.name.toLocaleLowerCase('vi'))})` : '';
const pl = v => `${v >= 0 ? 'Lời' : 'Lỗ'} ${money(Math.abs(v))}`;

// Vườn nhiều loại cây: mỗi cây một dòng, chi phí của lô cây nào tính cho cây đó
function cropLines(r) {
  return `<ul class="list" style="margin-top:8px">${r.crops.map(g => `<li><div class="main"><b>${esc(g.name)}</b><span class="small muted">${g.revenue ? `Bán ${money(g.revenue)} · chi ${money(g.cost)}` : `Chưa bán · đã chi ${money(g.cost)}`}${g.owed > 0 ? ` · người mua còn nợ ${money(g.owed)}` : ''}</span></div>
    ${g.revenue ? `<span class="end ${g.profit >= 0 ? 'good' : 'bad'}"><b>${pl(g.profit)}</b></span>` : ''}</li>`).join('')}</ul>
    ${r.shared ? `<p class="small muted">Chi chung cả vườn (ca làm không chọn lô): ${money(r.shared)}, chưa chia cho cây nào.</p>` : ''}
    ${r.crops.map(perKg).join('')}`;
}

function profitCard(season, r) {
  const many = r.crops.length > 1;
  return `<article class="card">
    <p class="muted">${esc(season.name)} (${fmtDate(season.from)} – ${fmtDate(season.to)})</p>
    ${many ? '<p class="small muted" style="margin:0">Cả vườn</p>' : ''}
    <p class="big-num ${r.revenue ? (r.profit >= 0 ? 'good' : 'bad') : ''}">${r.revenue ? pl(r.profit) : 'Chưa ghi lần bán nào'}</p>
    <div class="g2" style="margin-top:8px">
      <div><p class="muted small">Tiền bán</p><p><b>${money(r.revenue)}</b></p></div>
      <div><p class="muted small">Chi phí${many ? ' cả vườn' : ''}</p><p><b>${money(r.cost)}</b></p></div>
    </div>
    ${r.owed > 0 ? `<p class="small">Trong tiền bán còn <b class="bad">${money(r.owed)}</b> người mua chưa trả.</p>` : ''}
    ${many ? cropLines(r) : (r.crops[0] && r.crops[0].products.length === 1 ? perKg({ ...r.crops[0], name: '' }) : '')}
    ${r.unsold.length ? `<p class="small muted">Còn trong nhà chưa bán: ${r.unsold.map(u => `${num(u.qty)} kg ${esc(u.product)}${u.value ? ` (khoảng ${moneyShort(u.value)} theo giá đã bán)` : ''}`).join(', ')}. Bán rồi thì lời lỗ sẽ đổi.</p>` : ''}
  </article>`;
}

function productCard(r) {
  if (!r.products.length) return '';
  return `<article class="card"><h3>Sản lượng</h3><ul class="list">${r.products.map(p => `<li><div class="main"><b>${esc(p.product)}</b><span class="small muted">Hái ${num(p.harvested)} kg · bán ${num(p.sold)} kg${p.avgPrice ? ` · giá TB ${money(p.avgPrice)}/kg` : ''}</span></div><span class="end">${money(p.revenue)}</span></li>`).join('')}</ul></article>`;
}

function plotCard(r) {
  const ps = r.plots.filter(p => p.kg || p.cost);
  if (!ps.length) return '';
  return `<article class="card"><h3>Theo lô</h3><ul class="list">${ps.map(p => `<li><div class="main"><b>${esc(p.name)}</b><span class="small muted">${p.kg ? `${num(p.kg)} kg${p.trees ? ` · ${num(p.kg / p.trees)} kg/${p.plot?.crop === 'tieu' ? 'trụ' : 'cây'}` : ''}` : 'Chưa ghi thu hoạch'} · chi ${moneyShort(p.cost)}${p.priced ? ` · bán ước ${moneyShort(p.revenueEst)}` : ''}</span></div>
    ${p.priced ? `<span class="end ${p.profitEst >= 0 ? 'good' : 'bad'}">${p.profitEst >= 0 ? 'Lời' : 'Lỗ'} ${moneyShort(Math.abs(p.profitEst))}</span>` : ''}</li>`).join('')}</ul>
    <p class="small muted">Tiền bán mỗi lô là ước tính: số ký hái ở lô nhân giá bán trung bình của vụ. "Cả vườn" là ca làm và lần hái không chọn lô.</p></article>`;
}

export function render(root) {
  const season = byId('seasons', st.season) || currentSeason();
  if (season) st.season = season.id;
  const owing = buyersOwing();
  const stock = inStock();
  let body;
  if (!season) body = `<p class="empty">Tạo vụ trước để tính lời lỗ theo vụ. <button class="btn sm pri" data-newseason>Tạo vụ</button></p>`;
  else {
    const r = seasonReport(season);
    const left = saleOwing();
    body = `<div class="grid">${profitCard(season, r)}${productCard(r)}${plotCard(r)}
      ${owing.length ? `<article class="card"><h3>Người mua còn nợ</h3><ul class="list">${owing.map(b => `<li><div class="main"><b>${esc(b.name)}</b></div><span class="end"><b class="bad">${money(b.owed)}</b> <button class="btn sm" data-receive="${esc(b.name)}">Đã trả</button></span></li>`).join('')}</ul></article>` : ''}
      ${stock.length ? `<article class="card"><h3>Còn trong nhà</h3><ul class="list">${stock.map(x => `<li><span class="main">${esc(x.product)}</span><span class="end"><b>${num(x.qty)}</b> kg</span></li>`).join('')}</ul><p class="small muted">Tính mọi vụ: hái về trừ đã bán.</p></article>` : ''}
    </div>
    <article class="card" style="margin-top:16px"><h3>Các lần ghi trong vụ</h3>${r.entries.length ? `<ul class="list">${r.entries.map(x => row(x, left)).join('')}</ul>` : '<p class="muted">Chưa có. Bấm "+ Thu hoạch" khi hái xong, "+ Bán" khi bán cho thương lái.</p>'}</article>`;
  }
  root.innerHTML = `
  <div class="head"><h1>Thu hoạch & bán</h1>
    <div class="row"><button class="btn" data-harvest>+ Thu hoạch</button><button class="btn pri" data-sale>+ Bán</button></div></div>
  ${S.seasons.length ? `<div class="row" style="margin-bottom:14px"><select id="h-pick" aria-label="Chọn vụ" style="width:auto">${sorted('seasons', 'from').reverse().map(s => `<option value="${s.id}"${s.id === st.season ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><button class="btn sm" data-newseason>+ Vụ</button></div>` : ''}
  ${body}
  <p class="note" style="margin-top:14px">Chi phí lấy từ màn Chi phí, cách "Theo lúc dùng", trong khoảng ngày của vụ. Tiền bán tính các lần bán ghi là của vụ này, kể cả bán sau khi hết vụ.</p>`;
  root.onclick = e => {
    const b = e.target.closest('button, [data-row]');
    if (!b) return;
    if (b.hasAttribute('data-harvest')) return openHarvest();
    if (b.hasAttribute('data-sale')) return openSale();
    if (b.hasAttribute('data-newseason')) return openSeason();
    if (b.dataset.receive) return openReceive(b.dataset.receive);
    if (b.dataset.row) return openSaleRow(b.dataset.row);
  };
  const sel = root.querySelector('#h-pick');
  if (sel) sel.onchange = () => { st.season = sel.value; render(root); };
}
