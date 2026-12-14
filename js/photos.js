// Ảnh mặt hàng (nhãn bao, chai) và ảnh hoá đơn nhập hàng. Ảnh chỉ nằm trên máy này,
// không đi theo đồng bộ Google Sheets và file sao lưu.
import * as db from './db.js';
import { S, byId } from './store.js';
import { esc, uid } from './util.js';
import { shrinkImage } from './ui.js';

const urls = new Map();
export async function photoUrl(id) {
  if (!id) return '';
  if (!urls.has(id)) {
    const p = await db.get('photos', id);
    urls.set(id, p?.blob ? URL.createObjectURL(p.blob) : '');
  }
  return urls.get(id);
}

// Ảnh đầu tiên của mặt hàng, để làm ảnh nhỏ trong danh sách
export const itemPhoto = id => (byId('items', id)?.photoIds || [])[0] || '';

// Ô ảnh nhỏ: vẽ trước một khung trống, fillThumbs() gắn ảnh sau
export const thumb = (photoId, cls = '') => photoId ? `<img class="thumb ${cls}" data-photo="${esc(photoId)}" alt="">` : '';
export async function fillThumbs(root) {
  for (const img of root.querySelectorAll('img[data-photo]')) {
    if (img.src) continue;
    const u = await photoUrl(img.dataset.photo);
    if (u) img.src = u;
    else if (img.classList.contains('sm')) img.remove();
    else { const ph = document.createElement('span'); ph.className = 'thumb none'; ph.setAttribute('aria-hidden', 'true'); img.replaceWith(ph); }
  }
}

export async function removePhotos(ids = []) {
  for (const id of ids) {
    await db.del('photos', id);
    const u = urls.get(id); if (u) URL.revokeObjectURL(u);
    urls.delete(id);
  }
}

// Chọn ảnh trong biểu mẫu. Giữ trạng thái riêng nên biểu mẫu vẽ lại vẫn còn ảnh đã chọn.
export function photoPicker(ids = [], { max = 3, label = '+ Thêm ảnh' } = {}) {
  const st = { keep: [...ids], added: [], removed: [] };
  const all = () => [...st.keep.map(id => ({ id })), ...st.added];
  const pk = {
    html: () => `<div class="photo-pick"><div class="photos" data-pk></div><div class="row"><label class="btn sm" data-pklabel style="width:max-content;color:var(--ink)"><input type="file" accept="image/*" capture="environment" hidden data-pkin>${esc(label)}</label><label class="btn sm ghost" data-pklabel style="width:max-content;color:var(--ink)"><input type="file" accept="image/*" multiple hidden data-pkin>Chọn từ máy</label></div></div>`,
    async bind(root) {
      const box = root.querySelector('[data-pk]');
      if (!box) return;
      const full = all().length >= max;
      root.querySelectorAll('[data-pklabel]').forEach(l => { l.hidden = full; });
      box.innerHTML = all().map(p => `<figure><img alt="Ảnh" ${p.url ? `src="${p.url}"` : `data-photo="${esc(p.id)}"`}><button type="button" data-pkrm="${esc(p.id)}" aria-label="Bỏ ảnh">✕</button></figure>`).join('');
      fillThumbs(box);
      box.onclick = e => {
        const b = e.target.closest('[data-pkrm]'); if (!b) return;
        e.stopPropagation();
        const id = b.dataset.pkrm, k = st.added.findIndex(p => p.id === id);
        if (k >= 0) { URL.revokeObjectURL(st.added[k].url); st.added.splice(k, 1); } else { st.keep = st.keep.filter(x => x !== id); st.removed.push(id); }
        pk.bind(root);
      };
      root.querySelectorAll('[data-pkin]').forEach(inp => {
        inp.onchange = async () => {
          for (const f of inp.files) {
            if (all().length >= max) break;
            const blob = await shrinkImage(f);
            st.added.push({ id: uid(), blob, url: URL.createObjectURL(blob) });
          }
          inp.value = '';
          pk.bind(root);
        };
      });
    },
    // Ghi ảnh mới vào máy, xoá ảnh đã bỏ. Trả về danh sách id ảnh cuối cùng.
    async commit(owner) {
      for (const p of st.added) { await db.put('photos', { id: p.id, blob: p.blob, ...owner }); urls.set(p.id, p.url); }
      await removePhotos(st.removed);
      const out = [...st.keep, ...st.added.map(p => p.id)];
      st.keep = out; st.added = []; st.removed = [];
      return out;
    },
    // Bỏ ảnh vừa chọn khi người dùng không lưu
    discard() { for (const p of st.added) URL.revokeObjectURL(p.url); st.added = []; }
  };
  return pk;
}
