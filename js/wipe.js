// @ts-check
// Xoá toàn bộ dữ liệu trên máy (Cài đặt, hay Quên mã khoá), và hộp hỏi phải gõ chữ XOA mới xoá được.
// Dùng thử 29/12/2026 (tổ 5 nhà): máy anh Sáu dùng chung với con, nút Xoá toàn bộ chỉ hỏi một lần, trẻ bấm thử là mất sổ.
import * as db from './db.js';
import { S, DATA, DEFAULTS, load, emit, markChanged } from './store.js';
import { $, esc } from './util.js';
import { parkToast } from './ui.js';
import * as cloud from './cloud.js';
import { clearAllGeo } from './plotGeo.js';
import { dropUndo } from './restoreSafe.js';
import { clearErrors } from './errlog.js';
import { clearLock } from './appLock.js';
import { seedGuide } from './views/guide.js';

const ok = v => /^xo[aá]$/i.test(String(v || '').normalize('NFC').trim());

/** Hỏi lại, phải gõ chữ XOA mới bấm được nút xoá. Trả về true khi đồng ý */
export function askWord(msg, label = 'Xoá') {
  return new Promise(res => {
    const d = $('#ask');
    parkToast();
    d.innerHTML = `<p>${esc(msg)}</p><label><span>Gõ chữ XOA để xoá</span><input id="ask-word" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <div class="row end"><button type="button" class="btn" data-a="0">Thôi</button><button type="button" class="btn danger" data-a="1" disabled>${esc(label)}</button></div>`;
    const inp = d.querySelector('#ask-word'), go = d.querySelector('[data-a="1"]');
    inp.oninput = () => { go.disabled = !ok(inp.value); };
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; d.close(); res(b.dataset.a === '1'); };
    d.oncancel = () => res(false);
    d.showModal();
    inp.focus();
  });
}

/**
 * Xoá sổ ghi, ảnh, cài đặt (tên vườn, vị trí, đồng bộ, nhóm, cách ghép cột), vị trí đo lô, sổ cũ giữ khi mở file
 * sao lưu và mã khoá trên máy này. keep: bản ghi giữ lại (phần tự ghi khi xoá vườn mẫu).
 */
export async function wipeDevice(keep = []) {
  // Đăng xuất trước để việc xoá trên máy không bị gửi lên xoá luôn sổ trên tài khoản
  if (cloud.loggedIn()) await cloud.logout();
  const sample = !!S.settings.sample;
  for (const st of [...DATA, 'photos']) await db.clear(st);
  await db.put('meta', { ...DEFAULTS, schema: S.settings.schema, id: 'settings' });
  await clearAllGeo();
  await dropUndo();
  if (!sample) clearLock();
  for (const o of keep) await db.put(o.store, o.rec);
  clearErrors();
  await load();
  await seedGuide();
  markChanged(0);
  emit();
}
