// Thu hoạch và bán: sản lượng, tiền bán, người mua còn nợ, lời lỗ mỗi vụ
import { S, byId, sorted, currentSeason, treeWord } from '../store.js';
import { esc, fmtDate, fmtDay, num, money, moneyShort, today, addDays } from '../util.js';
import { buyersOwing, inStock, saleTotal, saleOwing, isFresh } from '../sales.js';
import { openHarvest, openSale, openReceive, openSaleRow } from './harvestForms.js';
import { openDry } from './dryForm.js';
import { splitWord } from '../plotKg.js';
import { openSeason } from './settings.js';
import { oversold } from '../seasonStock.js';
import { seasonGapCard, seasonGapClick } from './seasonNudge.js';
import { compareCard } from './seasonCompare.js';
import { seasonResult } from '../youngPlots.js';

export const title = 'Thu hoạch & bán';
const st = { season: '' };

function row(s, owing) {
  if (s.kind === 'thu') {
    const plots = (s.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'Cả vườn';
    return `<li class="tap" data-row="${s.id}"><div class="main"><b>Thu ${num(s.qty)} kg ${esc(s.product)}</b><span class="small muted">${fmtDay(s.date)} · ${esc(plots)}${s.note ? ' · ' + esc(s.note) : ''}${s.by ? ' · ghi ở ' + esc(s.by) : ''}</span></div></li>`;
  }
  if (s.kind === 'phoi') {
    const plots = (s.plotIds || []).map(id => byId('plots', id)?.name).filter(Boolean).join(', ') || 'Cả vườn';
    return `<li class="tap" data-row="${s.id}"><div class="main"><b>Phơi ${num(s.fromQty)} kg ${esc(s.from)} ra ${num(s.qty)} kg ${esc(s.product)}</b><span class="small muted">${fmtDay(s.date)} · ${esc(plots)}${s.note ? ' · ' + esc(s.note) : ''}${s.by ? ' · ghi ở ' + esc(s.by) : ''}</span></div></li>`;
  }
  if (s.kind === 'ban') {
    const rest = owing[s.id] || 0;
    return `<li class="tap" data-row="${s.id}"><div class="main"><b>Bán ${num(s.qty)} kg ${esc(s.product)}</b><span class="small muted">${fmtDay(s.date)} · ${money(s.price)}/kg${s.buyer ? ' · ' + esc(s.buyer) : ''}${s.by ? ' · ghi ở ' + esc(s.by) : ''}${rest > 0 ? ` · <span class="bad">còn thiếu ${money(rest)}</span>` : ''}</span></div><span class="end"><b>${money(saleTotal(s))}</b></span></li>`;
  }
  return `<li class="tap" data-row="${s.id}"><div class="main"><b>${esc(s.buyer)} trả thêm</b><span class="small muted">${fmtDay(s.date)}${s.note ? ' · ' + esc(s.note) : ''}</span></div><span class="end">${money(s.amount)}</span></li>`;
}

// Giá mỗi ký theo hàng khô nếu đã có; tính theo hàng khô thì chỉ lấy phần chi phí của hàng tươi đã phơi, mới hái thì chỉ các lô đã hái
const perKg = g => g.main && g.costPerKg ? `<p class="small">Làm ra mỗi ký ${esc(g.main.product)} tốn khoảng <b>${money(g.costPerKg)}</b>${g.main.avgPrice ? `, bán trung bình <b>${money(g.main.avgPrice)}</b>` : ''}${r2(g)}.${partly(g)}${g.spread ? ' ' + splitNote(g.spread, g.crop) : ''}${g.main.fresh ? ' Phơi xong ghi số ký khô thì app tính lại theo hàng khô.' : ''}</p>` : '';
const r2 = g => g.name || g.partial ? ` (chi phí ${g.partial ? (g.partial.dry ? 'phần hàng tươi đã phơi' : 'các lô đã hái') : 'các lô ' + esc(g.name.toLocaleLowerCase('vi'))})` : '';
// Chi phí Cả vườn chia vào các lô: theo số trụ (cây), có lô chưa ghi số trụ thì chia đều và nhắc ghi
function splitNote(sp, crop, amt = 0) {
  const w = splitWord(Object.keys(sp.w)) || treeWord(crop), what = `Chi phí Cả vườn${amt ? ` (${money(Math.round(amt))})` : ''}`;
  if (Object.keys(sp.w).length < 2) return `${what} đã tính vào lô của vườn.`;
  if (sp.byArea) return `${what} đã chia cho các lô theo diện tích, vì vườn có nhiều loại cây.`;
  if (sp.byTrees) return `${what} đã chia cho các lô theo số ${w}.`;
  return `${what} đã chia đều cho các lô vì ${sp.missing.map(id => esc(byId('plots', id)?.name || '')).join(', ')} chưa ghi số ${w}. Ghi số ${w} của lô ở Cài đặt thì app chia theo ${w}.`;
}
const partly = g => !g.partial ? '' : g.partial.dry
  ? ` Tính đến nay: ${g.partial.done}/${g.partial.of} lô đã phơi${g.partial.part ? `, trong đó ${g.partial.part} lô mới phơi một phần` : ''}. Phần tươi chưa phơi chưa tính vào.`
  : ` Tính đến nay: mới hái ${g.partial.done}/${g.partial.of} lô.`;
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
    ${r.revenue ? `<p class="small muted" style="margin:0">Tiền đã bán trừ chi phí${r.unsold.length ? ', chưa tính hàng còn trong nhà' : ''}</p>` : ''}
    <p class="big-num ${r.revenue ? (r.profit >= 0 ? 'good' : 'bad') : ''}">${r.revenue ? pl(r.profit) : 'Chưa ghi lần bán nào'}</p>
    <div class="g2" style="margin-top:8px">
      <div><p class="muted small">Tiền bán</p><p><b>${money(r.revenue)}</b></p></div>
      <div><p class="muted small">Chi phí${many ? ' cả vườn' : ''}</p><p><b>${money(r.cost)}</b></p></div>
    </div>
    ${r.young ? `<p class="small">Chi phí lô mới trồng chưa cho trái (${r.young.names.map(esc).join(', ')}) ${money(Math.round(r.young.cost))} để riêng, không trừ vào lời lỗ vụ này. Muốn tính vào thì bỏ dấu "Lô mới trồng" ở Cài đặt › Lô.</p>` : ''}
    ${r.owed > 0 ? `<p class="small">Trong tiền bán còn <b class="bad">${money(r.owed)}</b> người mua chưa trả.</p>` : ''}
    ${many ? cropLines(r) : (r.crops[0] ? perKg({ ...r.crops[0], name: '' }) : '')}
    ${oversold(season).map(o => `<p class="small bad">Vụ này bán ${num(o.out)} kg ${esc(o.product)}, nhiều hơn số làm ra trong vụ (${num(o.made)} kg). Có lần bán là hàng của vụ khác: bấm vào lần bán ở "Các lần ghi trong vụ", đổi ô "Của vụ" cho đúng.</p>`).join('')}
    ${r.unsold.length ? `<p class="small muted">Còn trong nhà chưa bán: ${r.unsold.map(u => `${num(u.qty)} kg ${esc(u.product)}${u.value ? ` (khoảng ${moneyShort(u.value)} theo giá đã bán)` : ''}`).join(', ')}. Bán rồi thì lời lỗ sẽ đổi.</p>` : ''}
  </article>`;
}

// Hàng tươi đã phơi hết thì không ghi "bán 0 kg" và "0 đ" (dễ hiểu là bán lỗ)
const soldLine = p => p.sold ? ` · bán ${num(p.sold)} kg${p.avgPrice ? ` · giá TB ${money(p.avgPrice)}/kg` : ''}` : p.harvested && p.dried >= p.harvested ? '' : ' · chưa bán';
function productCard(r) {
  if (!r.products.length) return '';
  return `<article class="card"><h3>Sản lượng</h3><ul class="list">${r.products.map(p => `<li><div class="main"><b>${esc(p.product)}</b><span class="small muted">${[p.harvested ? `Hái ${num(p.harvested)} kg` : '', p.made ? `phơi được ${num(p.made)} kg` : '', p.dried ? `đã phơi ${num(p.dried)} kg` : ''].filter(Boolean).join(' · ') || 'Chưa ghi thu hoạch'} ${soldLine(p)}</span></div>${p.revenue ? `<span class="end">${money(p.revenue)}</span>` : ''}</li>`).join('')}</ul></article>`;
}

// Lô đang hái dở: vụ chưa hết, còn hàng tươi chưa phơi hay mới hái trong 30 ngày qua. Lỗ ước lúc này chưa nói gì.
function picking(season, p) {
  const t = today();
  if (season.to && season.to < t) return false;
  return p.fresh > 0 || (S.sales || []).some(x => x.kind === 'thu' && x.date >= addDays(t, -30) && x.date <= t
    && ((x.plotIds || []).length ? x.plotIds.includes(p.id) : p.id === '_all'));
}
const plotPl = (season, p) => p.profitEst < 0 && picking(season, p) ? '<span class="end muted small">Đang hái dở</span>'
  : `<span class="end ${p.profitEst >= 0 ? 'good' : 'bad'}">${p.profitEst >= 0 ? 'Ước lời' : 'Ước lỗ'} ${moneyShort(Math.abs(p.profitEst))}</span>`;
function plotCard(season, r) {
  const ps = r.plots.filter(p => p.kg || p.cost);
  if (!ps.length) return '';
  const unfinished = ps.some(p => p.priced && p.profitEst < 0 && picking(season, p));
  return `<article class="card"><h3>Theo lô</h3><ul class="list">${ps.map(p => `<li><div class="main"><b>${esc(p.name)}</b><span class="small muted">${p.kg ? plotKg(p) : 'Chưa ghi thu hoạch'} · chi ${moneyShort(p.cost)}${r.young?.ids.includes(p.id) ? ' (lô mới trồng, không trừ vào lời vụ)' : ''}${p.priced ? ` · bán ước ${moneyShort(p.revenueEst)}` : ''}</span></div>
    ${p.priced ? plotPl(season, p) : ''}</li>`).join('')}</ul>
    ${r.spread ? `<p class="small">Chi mỗi lô đã gồm phần chi phí chung. ${splitNote(r.split, S.plots.find(p => r.split.w[p.id] !== undefined)?.crop, r.spread)}</p>` : ''}
    ${unfinished ? '<p class="small">Lô "Đang hái dở" mới hái, mới phơi một phần nên tiền bán ước còn ít hơn chi phí. Hái, phơi xong cả lô thì app mới tính lời lỗ của lô đó.</p>' : ''}
    <p class="small muted">Lời lỗ mỗi lô là ước tính, chưa phải tiền đã về: lấy hết số ký của lô, kể cả số ký chưa bán, nhân giá bán trung bình của vụ${r.unsold.length ? ` (vụ này còn ${r.unsold.map(u => `${num(u.qty)} kg ${esc(u.product)}`).join(', ')} chưa bán)` : ''}. Hàng tươi đã phơi thì tính theo số ký khô. "Cả vườn" là ca làm và lần hái không chọn lô.</p></article>`;
}
// Số ký của lô: hàng khô và hàng tươi chưa phơi để riêng, kg/trụ tính theo hàng khô
function plotKg(p) {
  const w = treeWord(p.plot?.crop);
  const per = (q, x) => p.trees ? ` · ${num(q / p.trees)} kg${x}/${w}` : '';
  // Hái chung chia theo số cây ra số lẻ (466,67 kg): từ 10 kg trở lên làm tròn tới ký
  const kg = (/** @type {number} */ q) => num(q >= 10 ? Math.round(q) : Math.round(q * 10) / 10);
  const dry = p.dry ? `${kg(p.dry)} kg ${esc(p.dryName)}${per(p.dry, '')}` : '';
  const fresh = p.fresh ? `${p.dry ? 'còn ' : ''}${kg(p.fresh)} kg ${esc(p.freshName)} chưa phơi${p.dry ? '' : per(p.fresh, ' tươi')}` : '';
  return [dry, fresh].filter(Boolean).join(' · ');
}

export function render(root) {
  const season = byId('seasons', st.season) || currentSeason();
  if (season) st.season = season.id;
  const owing = buyersOwing();
  const stock = inStock();
  let body;
  if (!season) body = `<p class="empty">Tạo vụ trước để tính lời lỗ theo vụ. <button class="btn sm pri" data-newseason>Tạo vụ</button></p>`;
  else {
    const r = seasonResult(season);
    const left = saleOwing();
    body = `<div class="grid">${profitCard(season, r)}${productCard(r)}${plotCard(season, r)}
      ${owing.length ? `<article class="card"><h3>Người mua còn nợ</h3><ul class="list">${owing.map(b => `<li><div class="main"><b>${esc(b.name)}</b></div><span class="end"><b class="bad">${money(b.owed)}</b> <button class="btn sm" data-receive="${esc(b.name)}">Đã trả</button></span></li>`).join('')}</ul></article>` : ''}
      ${compareCard(season.id)}
      ${stock.length ? `<article class="card"><h3>Còn trong nhà</h3><ul class="list">${stock.map(x => `<li><span class="main">${esc(x.product)}</span><span class="end"><b>${num(x.qty)}</b> kg${isFresh(x.product) ? ` <button class="btn sm" data-dryfrom="${esc(x.product)}">Phơi xong</button>` : ''}</span></li>`).join('')}</ul><p class="small muted">Tính mọi vụ: hái về, phơi xong, trừ đã bán và đã đem phơi.</p></article>` : ''}
    </div>
    <article class="card" style="margin-top:16px"><h3>Các lần ghi trong vụ</h3>${r.entries.length ? `<ul class="list">${r.entries.map(x => row(x, left)).join('')}</ul>` : '<p class="muted">Chưa có. Bấm "+ Thu hoạch" khi hái xong, "Phơi xong" khi phơi, sấy xong một mẻ, "+ Bán" khi bán cho thương lái.</p>'}</article>`;
  }
  root.innerHTML = `
  <div class="head"><h1>Thu hoạch & bán</h1>
    <div class="row"><button class="btn" data-harvest>+ Thu hoạch</button><button class="btn" data-dry>Phơi xong</button><button class="btn pri" data-sale>+ Bán</button></div></div>
  ${S.seasons.length ? `<div class="row" style="margin-bottom:14px"><select id="h-pick" aria-label="Chọn vụ" style="width:auto">${sorted('seasons', 'from').reverse().map(s => `<option value="${s.id}"${s.id === st.season ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select><button class="btn sm" data-newseason>+ Vụ</button></div>` : ''}
  ${seasonGapCard(false)}
  ${body}
  <p class="note" style="margin-top:14px">Chi phí lấy từ màn Chi phí, cách "Theo lúc dùng", trong khoảng ngày của vụ. Tiền bán tính các lần bán ghi là của vụ này, kể cả bán sau khi hết vụ.</p>`;
  root.onclick = e => {
    if (seasonGapClick(e)) return;
    const b = e.target.closest('button, [data-row], [data-season]');
    if (!b) return;
    if (b.dataset.season) { st.season = b.dataset.season; render(root); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-harvest')) return openHarvest();
    if (b.hasAttribute('data-sale')) return openSale();
    if (b.hasAttribute('data-dry')) return openDry();
    if (b.dataset.dryfrom) return openDry(null, { from: b.dataset.dryfrom });
    if (b.hasAttribute('data-newseason')) return openSeason();
    if (b.dataset.receive) return openReceive(b.dataset.receive);
    if (b.dataset.row) return openSaleRow(b.dataset.row);
  };
  const sel = root.querySelector('#h-pick');
  if (sel) sel.onchange = () => { st.season = sel.value; render(root); };
}
