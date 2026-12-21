// Các mảnh của màn Nhập từ Excel: chữ mô tả từng mục, chọn cây trồng cho lô mới,
// nhắc nhập số trụ cho lô vừa tạo từ file, file mẫu.
import { S, CROPS, cropName, treeWord, save } from '../store.js';
import { esc, num, money } from '../util.js';
import { toast, opt } from '../ui.js';
import { writeXlsx } from '../xlsx.js';
import { importCounts, templateSheets } from '../importer.js';
import { plotsNeedTrees } from '../importPlots.js';

export const unitOf = k => k === 'buy' ? 'lần nhập hàng' : k === 'other' ? 'khoản chi' : k === 'plots' ? 'lô' : 'ca làm';

// "4 khoản chi, 2 lần trả công" cho một lần nhập
export function importParts(imp) {
  const c = importCounts(imp);
  return [c.shifts && `${c.shifts} ${imp.kind === 'other' ? 'khoản chi' : 'ca làm'}`, c.purchases && `${c.purchases} lần nhập hàng`, c.payments && `${c.payments} lần trả công`,
    c.dealerPays && `${c.dealerPays} lần trả nợ đại lý`, c.plots && `${c.plots} lô`].filter(Boolean).join(', ');
}

// Dòng phụ của một mục trong phần xem trước
export function detail(kind, g) {
  if (kind === 'buy') return g.items.map(x => `${x.name} ${num(x.qty)}`).join(', ') + (!g.dealer ? '' : g.owe ? ` · trả ${money(g.total - g.owe)}, còn nợ ${money(g.owe)}` : ' · đã trả đủ');
  if (kind === 'other') return [g.plots.join(', '), g.note].filter(Boolean).join(' · ');
  if (kind === 'plots') return plotLine(g);
  return [g.plots.join(', ') || 'Cả vườn', g.mats.map(x => `${x.name} ${num(x.qty)}`).join(', '), g.labor.map(l => `${l.name} ${num(l.cong)} ${l.by === 'kg' ? 'kg hái' : 'công'}`).join(', '), g.notes.join('; ')].filter(Boolean).join(' · ');
}
function plotLine(g) {
  const crop = g.crop || '', w = treeWord(crop || S.plots.find(p => p.id === g.plotId)?.crop);
  const bits = [crop && cropName(crop), g.trees && `${num(g.trees)} ${w}`, g.rows && g.cols && `${num(g.rows)} hàng × ${num(g.cols)} ${w}`, g.year && `trồng ${g.year}`, g.area].filter(Boolean);
  if (!g.plotId) return ['Lô mới', ...bits].join(' · ');
  return g.dup ? 'Đã có, không có gì để điền thêm' : 'Đã có, điền thêm: ' + bits.join(' · ');
}

// "Sẽ tạo mới: …" ở phần xem trước
export function newBits(pv) {
  return [
    pv.newItems.size && `${pv.newItems.size} vật tư (${[...pv.newItems.values()].slice(0, 4).map(x => x.name).join(', ')}${pv.newItems.size > 4 ? '…' : ''})`,
    pv.newPlots.size && `${pv.newPlots.size} lô (${[...pv.newPlots.values()].slice(0, 4).join(', ')})`,
    pv.newWorkers.size && `${pv.newWorkers.size} người làm (${[...pv.newWorkers.values()].slice(0, 4).join(', ')})`,
    pv.newDealers.size && `${pv.newDealers.size} đại lý (${[...pv.newDealers.values()].slice(0, 4).join(', ')})`
  ].filter(Boolean);
}

// Lô mới tạo khi nhập ca làm, chi phí: hỏi cây trồng một lần (app đoán sẵn theo chữ trong file)
export function cropPick(pv, crop) {
  if (pv.kind === 'plots' || !pv.newPlots.size) return '';
  return `<label class="crop-pick"><span>Cây trồng của ${pv.newPlots.size} lô mới</span><select id="o-crop">${Object.entries(CROPS).map(([k, v]) => opt(k, v.name, crop)).join('')}</select></label>
    <p class="small muted">Lô tiêu đếm theo trụ, sơ đồ trụ và gợi ý bệnh theo cây này. Sửa từng lô sau trong Cài đặt.</p>`;
}

// Lô vừa tạo từ file mà chưa có số trụ: nhập ngay ở đây, để chia chi phí theo trụ và vẽ sơ đồ
export function treesCard() {
  const ps = plotsNeedTrees();
  if (!ps.length) return '';
  const w = ps.every(p => p.crop === 'tieu') ? 'trụ' : ps.some(p => p.crop === 'tieu') ? 'trụ, cây' : 'cây';
  return `<article class="card trees-card" style="margin-top:16px">
    <h2>${ps.length} lô từ file chưa có số ${w}</h2>
    <p class="small muted">Có số ${w} thì chi phí chung chia theo lô cho đúng, và vẽ được sơ đồ. Chưa biết thì để trống, nhập sau trong Cài đặt.</p>
    <div class="map-grid">${ps.map(p => `<label><span>${esc(p.name)} · số ${treeWord(p.crop)}</span><input data-trees="${esc(p.id)}" inputmode="numeric" placeholder="VD: 600"></label>`).join('')}</div>
    <div class="row"><button class="btn pri" data-savetrees>Lưu số ${w}</button><a class="btn ghost" href="#cai-dat">Sửa lô trong Cài đặt</a></div>
  </article>`;
}
export async function saveTrees(root) {
  let n = 0;
  for (const inp of root.querySelectorAll('[data-trees]')) {
    const v = Math.round(+String(inp.value).replace(/[.,\s]/g, '')) || 0;
    const p = S.plots.find(x => x.id === inp.dataset.trees);
    if (p && v > 0) { await save('plots', { ...p, trees: v }); n++; }
  }
  toast(n ? `Đã lưu số trụ cho ${n} lô` : 'Chưa nhập số nào');
}

export function downloadTemplate() {
  const blob = new Blob([writeXlsx(templateSheets())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'nongdan-mau-nhap.xlsx';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Đã tải file mẫu. Ghi số liệu vào rồi chọn lại file ở đây.');
}
