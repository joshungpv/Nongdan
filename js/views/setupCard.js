// Vườn mới: thẻ "làm tiếp" trên Hôm nay, dẫn người mới qua các bước đầu sau khi tạo lô.
// Bước nào đã có dữ liệu thì tự gạch. Xong hết hoặc bấm Ẩn thì thôi hiện (chỉ trên máy này).
import { S, setSettings } from '../store.js';
import { openJobs, jobsByWorker, hasLayout } from '../posts.js';
import { esc, num } from '../util.js';
import { splitWord } from '../plotKg.js';
import { geoCount } from '../plotGeo.js';

// Lời nhắc vẽ sơ đồ: vườn tiêu gọi là trụ, sầu riêng, cà phê gọi là cây
const word = () => splitWord(S.plots.map(p => p.id));
const one = () => word().split(',')[0];
// Tên sơ đồ: vườn một loại cây gọi theo cây đó (sơ đồ cây với sầu riêng, cà phê), vườn nhiều loại giữ "trụ" như tên mục Sơ đồ trụ
const mapWord = () => word().includes(',') ? 'trụ' : word();
function hintMap() {
  return `Nhập số hàng, số ${word()} mỗi hàng của lô để chạm từng ${one()} ghi bệnh, chết, trồng dặm.`;
}

const steps = () => [
  // Chưa lô nào có sơ đồ: bước vẽ sơ đồ, không bắt buộc (không giữ thẻ lại, không tính vào "còn N bước"), để người mới biết có Sơ đồ trụ
  S.plots.some(hasLayout)
    ? { done: (S.posts || []).length > 0, go: '#so-do', name: `Đi vườn, ghi ${mapWord()} có chuyện trên Sơ đồ trụ`, hint: `Chỉ chạm ${one()} bệnh, chết, cần trồng dặm. ${one()[0].toUpperCase() + one().slice(1)} bình thường để trống.` }
    : { done: false, optional: true, go: '#so-do', name: `Vẽ sơ đồ ${mapWord()} (không bắt buộc)`, hint: hintMap() },
  // Đã có sơ đồ: gợi ý đo vị trí lô để app chỉ mình đang đứng ở trụ nào (không bắt buộc, dùng thử 22/12)
  ...(S.plots.some(hasLayout) ? [{ done: geoCount() > 0, optional: true, go: '#so-do', name: 'Đo vị trí lô (không bắt buộc)', hint: `Đứng ở 3 ${one()} của lô, bấm Đo vị trí lô trên Sơ đồ trụ. Đi vườn app chỉ bạn đang ở ${one()} nào. Vị trí chỉ nằm trên máy này.` }] : []),
  { done: S.seasons.length > 0, go: '#cai-dat', name: 'Đặt vụ mùa', hint: 'Để xem tổng chi phí cả vụ.' },
  { done: S.plans.length > 0, plan: true, name: 'Lập kế hoạch năm theo mẫu', hint: 'Tới ngày, app nhắc ở đây.' },
  { done: S.items.length > 0, go: '#kho', name: 'Nhập phân thuốc, vật tư đang có', hint: 'Mua chịu thì chọn đại lý để theo dõi nợ.' },
  { done: S.workers.length > 0, go: '#nhan-cong', name: 'Thêm người làm', hint: `Để giao việc theo ${one()} và tính tiền công.` },
];

/** Còn bước nào chưa làm và chưa ẩn thì hiện thẻ. */
export const showSetup = () => !S.settings.sample && !S.settings.setupHidden && S.plots.length > 0 && steps().some(s => !s.done && !s.optional);

export function setupCard() {
  if (!showSetup()) return '';
  const list = steps(), left = list.filter(s => !s.done && !s.optional).length;
  return `<article class="card setup-card">
    <h2>Vườn mới, làm tiếp <span class="badge warn">còn ${num(left)} bước</span></h2>
    <ul class="list">${list.map(s => `<li${s.done ? ' class="done"' : ''}><span aria-hidden="true">${s.done ? '✓' : '○'}</span><div class="main"><b>${esc(s.name)}</b>${s.done ? '' : `<span class="small muted">${esc(s.hint)}</span>`}</div>${s.done ? '' : s.plan ? '<button class="btn sm" data-plantpl>Mở</button>' : `<a class="btn sm" href="${s.go}">Mở</a>`}</li>`).join('')}</ul>
    <div class="row end"><button class="btn sm ghost" data-setuphide>Ẩn thẻ này</button></div>
  </article>`;
}

export const hideSetup = () => setSettings({ setupHidden: true });

/** Một dòng trong "Việc sắp tới": việc ghi trên sơ đồ trụ chưa làm, gộp theo người. */
export function postJobsRow() {
  const jobs = openJobs();
  if (!jobs.length) return '';
  const w = S.plots.some(p => p.crop === 'tieu') ? 'trụ' : 'cây';
  return `<li><span class="dot" style="background:var(--g)"></span><div class="main"><b>${num(jobs.length)} việc theo ${w} chưa làm</b><span class="small muted">${esc(jobsByWorker(jobs))}</span></div><a class="btn sm" href="#so-do">Xem</a></li>`;
}
