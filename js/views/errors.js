// Hộp Nhật ký lỗi: xem đúng chữ sẽ gửi, rồi gửi qua Zalo, chép hoặc tải về
import { esc, today } from '../util.js';
import { sheet, closeSheet, ask, toast } from '../ui.js';
import { list, reportText, clearErrors } from '../errlog.js';

export function errorCard() {
  const n = list().length;
  return `<article class="card">
      <h2>Báo lỗi cho người làm app</h2>
      <p class="small">${n ? `Máy đã ghi lại ${n} lỗi.` : 'Chưa ghi lại lỗi nào.'} Nhật ký chỉ nằm trên máy này, không tự gửi đi đâu.</p>
      <div class="row"><button class="btn sm" data-errors>Xem nhật ký lỗi</button></div>
    </article>`;
}

export function openErrorLog() {
  const items = list();
  const text = reportText(items);
  const b = sheet('Nhật ký lỗi', items.length ? `
    <p class="small">Đây là đúng chữ sẽ gửi đi. Không có tên lô, tên người, số tiền hay số điện thoại.</p>
    <textarea id="err-text" rows="12" readonly>${esc(text)}</textarea>
    <div class="row">
      <button type="button" class="btn pri" data-errshare>Gửi qua Zalo…</button>
      <button type="button" class="btn" data-errcopy>Chép</button>
      <button type="button" class="btn" data-errfile>Tải file</button>
    </div>
    <div class="row"><button type="button" class="btn sm danger" data-errclear>Xoá nhật ký lỗi</button></div>` :
    '<p class="muted">Chưa có lỗi nào được ghi lại. Khi app báo lỗi, quay lại đây để gửi cho người làm app.</p>');

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
  };
  b.onclick = async e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-errcopy')) return toast(await copy() ? 'Đã chép. Mở Zalo, dán vào tin nhắn rồi gửi.' : 'Máy không cho chép. Bấm Tải file.');
    if (t.hasAttribute('data-errshare')) {
      const ok = await copy();
      if (!navigator.share) return toast(ok ? 'Máy này không có nút chia sẻ. Đã chép: mở Zalo, dán vào tin nhắn rồi gửi.' : 'Máy không chia sẻ được. Bấm Tải file.');
      try { await navigator.share({ title: 'Nhật ký lỗi Nongdan', text }); }
      catch (err) { if (err?.name !== 'AbortError') toast(ok ? 'Không mở được chia sẻ. Đã chép: dán vào Zalo.' : 'Không mở được chia sẻ.'); }
      return;
    }
    if (t.hasAttribute('data-errfile')) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
      a.download = `nongdan-loi-${today()}.txt`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return toast('Đang tải file. Gửi file này qua Zalo.');
    }
    if (t.hasAttribute('data-errclear')) {
      if (!await ask('Xoá nhật ký lỗi trên máy này?')) return;
      clearErrors(); closeSheet(); toast('Đã xoá nhật ký lỗi');
      document.dispatchEvent(new Event('rerender'));
    }
  };
}
