// Thời tiết, lượng mưa tại vườn, lịch tưới
import { S, setSettings, wateringInfo } from '../store.js';
import { esc, today, fmtDay, fmtDM, num, toNum } from '../util.js';
import { toast, cols, ask } from '../ui.js';
import * as W from '../weather.js';

export const title = 'Thời tiết';
let places = [];
let msg = '';

export function render(root) {
  const s = S.settings, w = s.weather;
  const days = W.days();
  const t = today();
  const past = days.filter(d => d.date < t), next = days.filter(d => d.date >= t);
  const wi = wateringInfo();
  const c = w?.data?.current;

  root.innerHTML = `
  <div class="head"><h1>Thời tiết</h1>${s.lat != null ? '<button class="btn" data-refresh>Cập nhật</button>' : ''}</div>
  ${msg ? `<p class="banner">${esc(msg)}</p><br>` : ''}
  <div class="grid">
    <article class="card">
      <h2>Vị trí vườn</h2>
      <p>${s.lat != null ? `<b>${esc(s.place || 'Vị trí đã chọn')}</b> <span class="small muted">Toạ độ ${num(s.lat)} ; ${num(s.lon)}</span>` : '<span class="muted">Chưa chọn vị trí.</span>'}</p>
      <form id="find" class="row"><input id="q" placeholder="Gõ tên xã, huyện, VD: Buôn Ma Thuột" style="flex:1"><button class="btn sm">Tìm</button></form>
      ${places.length ? `<ul class="list">${places.map((p, i) => `<li class="tap" data-place="${i}"><span class="main">${esc(p.name)}</span></li>`).join('')}</ul>` : ''}
      <div class="row"><button class="btn sm" data-gps>Dùng vị trí hiện tại</button>${s.lat != null ? '<button class="btn sm danger" data-clearloc>Xoá vị trí</button>' : ''}</div>
      <p class="note">Vị trí vườn chỉ dùng để lấy thời tiết. App lưu nó trên máy này, làm tròn còn khoảng 1 km, và gửi cho Open-Meteo (máy chủ ở châu Âu) mỗi lần tải thời tiết. Cần có mạng; khi mất mạng, app hiện bản đã lưu lần trước. <a href="#du-lieu">Dữ liệu của bạn</a></p>
    </article>
    ${c ? `<article class="card">
      <h2>Bây giờ</h2>
      <p class="big-num">${Math.round(c.temperature_2m)}°C</p>
      <p>${esc(W.wmo(c.weather_code))} · độ ẩm ${Math.round(c.relative_humidity_2m)}% · gió ${Math.round(c.wind_speed_10m)} km/giờ</p>
      <p class="note">Cập nhật ${new Date(w.at).toLocaleString('vi-VN')}${w.sample ? ' · số liệu mẫu' : ''}</p>
    </article>` : ''}
    <article class="card">
      <h2>Lịch tưới</h2>
      <label><span>Tưới mỗi bao nhiêu ngày</span><input id="every" inputmode="numeric" value="${esc(s.waterEvery || '')}"></label>
      <p>${wi.last ? `Lần tưới trước: <b>${fmtDay(wi.last)}</b>` : 'Chưa ghi ca tưới nào.'}${wi.next ? `<br>Lần tới: <b>${fmtDay(wi.next)}</b>${wi.left < 0 ? ` <span class="badge low">trễ ${-wi.left} ngày</span>` : ''}` : ''}</p>
      ${days.length ? `<p class="small">Mưa 3 ngày qua: <b>${num(W.rainPast(3))} mm</b> · dự báo 2 ngày tới: <b>${num(W.rainNext(2))} mm</b>.${W.rainNext(2) >= 10 ? ' Sắp có mưa, có thể hoãn tưới.' : ''}</p>` : ''}
    </article>
  </div>
  ${days.length ? `<div class="grid" style="margin-top:14px">
    <article class="card"><h3>Lượng mưa 7 ngày qua (mm)</h3>${cols(past.map(d => ({ label: fmtDM(d.date), value: d.rain, text: d.rain ? num(d.rain) : '' })), 'rain')}</article>
    <article class="card"><h3>Dự báo 7 ngày</h3><ul class="list">${next.map(d => `<li><div class="main"><b>${d.date === t ? 'Hôm nay' : fmtDay(d.date)}</b><span class="small muted">${esc(W.wmo(d.code))}</span></div><span class="end">${Math.round(d.tmin)}–${Math.round(d.tmax)}°C<br><span class="small ${d.rain >= 10 ? 'warn' : 'muted'}">${num(d.rain)} mm${d.prob != null ? ` · ${d.prob}%` : ''}</span></span></li>`).join('')}</ul></article>
  </div>` : ''}`;

  root.querySelector('#find').onsubmit = async e => {
    e.preventDefault();
    const q = root.querySelector('#q').value.trim();
    if (!q) return;
    try { places = await W.searchPlace(q); msg = places.length ? '' : 'Không tìm thấy nơi này. Thử gõ tên huyện hoặc tỉnh.'; }
    catch (err) { places = []; msg = 'Không tìm được vì không có mạng hoặc bị chặn.'; }
    render(root);
  };
  root.querySelector('#every').onchange = e => setSettings({ waterEvery: Math.max(0, Math.round(toNum(e.target.value))) });
  root.onclick = async e => {
    const p = e.target.closest('[data-place]');
    if (p) { const pl = places[+p.dataset.place]; places = []; await setSettings({ lat: pl.lat, lon: pl.lon, place: pl.name }); return update(); }
    if (e.target.closest('[data-refresh]')) return update();
    if (e.target.closest('[data-clearloc]')) {
      if (!await ask('Xoá vị trí vườn? App sẽ thôi lấy thời tiết cho tới khi bạn chọn lại vị trí.', 'Xoá vị trí')) return;
      places = []; msg = '';
      await W.clearPlace(); toast('Đã xoá vị trí vườn'); return;
    }
    if (e.target.closest('[data-gps]')) {
      if (!navigator.geolocation) return toast('Máy này không cho lấy vị trí');
      navigator.geolocation.getCurrentPosition(
        async pos => { await setSettings({ lat: pos.coords.latitude, lon: pos.coords.longitude, place: 'Vị trí của máy' }); update(); },
        () => toast('Không lấy được vị trí. Hãy gõ tên xã, huyện.'), { timeout: 15000 });
    }
  };
}

async function update() {
  try { await W.refresh(); msg = ''; toast('Đã cập nhật thời tiết'); }
  catch (e) { msg = 'Chưa tải được thời tiết: không có mạng hoặc trình duyệt chặn.' + (S.settings.weather?.data ? ' App vẫn dùng bản đã lưu.' : ' Có mạng thì bấm Cập nhật lại.'); }
  document.dispatchEvent(new Event('rerender'));
}
