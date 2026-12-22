// Gọi máy chủ Nongdan (bản 2.0.0). App và máy chủ cùng một địa chỉ: máy chủ ở đường dẫn api/.
// Trên GitHub Pages không có máy chủ: info() trả về null và app chạy như cũ, không có tài khoản.

export class ApiError extends Error {
  /** @param {string} msg @param {number} status @param {any} body */
  constructor(msg, status, body = {}) { super(msg); this.status = status; this.body = body; }
}

const base = () => new URL('api/', document.baseURI).href;

// Tên máy để người dùng nhận ra phiên đăng nhập, VD "iPhone · Safari"
export function deviceName(ua = navigator.userAgent) {
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Máy';
  const br = /Zalo/i.test(ua) ? 'Zalo' : /FBAN|FBAV/.test(ua) ? 'Facebook' : /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'trình duyệt';
  return `${os} · ${br}`;
}

/**
 * @param {string} method @param {string} path đường dẫn sau api/, VD "auth/login"
 * @param {{ token?: string, body?: any, raw?: Blob, type?: string, blob?: boolean, timeout?: number }} [o]
 */
export async function call(method, path, o = {}) {
  const headers = { 'x-device': encodeURIComponent(deviceName()) };
  if (o.token) headers.authorization = 'Bearer ' + o.token;
  let body;
  if (o.raw) { body = o.raw; headers['content-type'] = o.type || o.raw.type || 'application/octet-stream'; }
  else if (o.body !== undefined) { body = JSON.stringify(o.body); headers['content-type'] = 'application/json'; }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), o.timeout || 30000);
  let res;
  // keepalive: yêu cầu nhỏ vẫn đi tiếp khi app bị ẩn hay đóng (bà con khoá máy ngay sau khi ghi)
  const keepalive = typeof body === 'string' && body.length < 60000;
  try { res = await fetch(base() + path, { method, headers, body, signal: ctl.signal, cache: 'no-store', credentials: 'omit', keepalive }); }
  catch (e) { throw new ApiError(navigator.onLine === false ? 'Đang mất mạng' : 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.', 0); }
  finally { clearTimeout(t); }
  if (o.blob && res.ok) return res.blob();
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(json.error || `Máy chủ báo lỗi ${res.status}`, res.status, json);
  return json;
}

// Có máy chủ Nongdan ở cùng địa chỉ không. Hỏi một lần mỗi lần mở app.
let infoP = null, infoV = null;
export function info() {
  if (!infoP) {
    infoP = call('GET', 'info', { timeout: 8000 })
      .then(x => (infoV = x && x.name ? x : null))
      .catch(e => { if (e.status === 0) infoP = null; return null; }); // mất mạng: lần sau hỏi lại
  }
  return infoP;
}
export const resetInfo = () => { infoP = null; };
// Lần trả lời gần nhất của máy chủ (null khi chưa hỏi xong hoặc không có máy chủ), cho màn cần vẽ ngay
export const infoNow = () => infoV;
