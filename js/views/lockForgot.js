// Quên mã khoá: xoá sổ trên máy (phải gõ XOA), rồi về màn chào để mở lại từ file sao lưu
import { askWord, wipeDevice } from '../wipe.js';
import { toast } from '../ui.js';

export async function forgotLock() {
  if (!await askWord('Xoá toàn bộ sổ trên máy này và bỏ mã khoá? Không lấy lại được nếu chưa sao lưu. Xoá xong, mở lại sổ từ file sao lưu ở màn chào.')) return false;
  await wipeDevice();
  toast('Đã xoá sổ và bỏ mã khoá. Mở lại sổ từ file sao lưu ở màn chào.');
  location.hash = 'hom-nay';
  return true;
}
