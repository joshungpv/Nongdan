// Thời tiết lấy từ Open-Meteo (không cần khoá). Cần có mạng; khi mất mạng dùng bản đã lưu.
// Vị trí vườn chỉ dùng để lấy thời tiết, lưu trên máy, đã làm tròn còn khoảng 1 km (store.roundLoc).
import { S, setSettings, roundLoc } from './store.js';
import { today, addDays } from './util.js';

const WMO = { 0: 'Trời quang', 1: 'Ít mây', 2: 'Có mây', 3: 'Nhiều mây', 45: 'Sương mù', 48: 'Sương mù', 51: 'Mưa phùn', 53: 'Mưa phùn', 55: 'Mưa phùn', 56: 'Mưa phùn', 57: 'Mưa phùn', 61: 'Mưa nhẹ', 63: 'Mưa vừa', 65: 'Mưa to', 66: 'Mưa lạnh', 67: 'Mưa lạnh', 80: 'Mưa rào nhẹ', 81: 'Mưa rào', 82: 'Mưa rào to', 95: 'Dông', 96: 'Dông, mưa đá', 99: 'Dông, mưa đá' };
export const wmo = c => WMO[c] ?? 'Không rõ';

export async function refresh() {
  const { lat, lon } = roundLoc(S.settings);
  if (lat == null || lon == null) throw new Error('Chưa chọn vị trí vườn');
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max' +
    '&timezone=auto&past_days=7&forecast_days=7';
  const r = await fetch(u);
  if (!r.ok) throw new Error('Máy chủ thời tiết báo lỗi ' + r.status);
  const data = await r.json();
  await setSettings({ weather: { at: Date.now(), data, sample: false } });
  return data;
}

export async function searchPlace(q) {
  const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=vi&name=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('Không tìm được');
  const j = await r.json();
  return (j.results || []).map(p => ({ name: [p.name, p.admin2, p.admin1].filter(Boolean).join(', '), lat: p.latitude, lon: p.longitude }));
}

// Xoá vị trí vườn và thời tiết đã lưu
export const clearPlace = () => setSettings({ lat: null, lon: null, place: '', weather: null });

export const stale = (h = 3) => !S.settings.weather || Date.now() - S.settings.weather.at > h * 36e5;

// Danh sách ngày: [{date, code, tmax, tmin, rain, prob}]
export function days() {
  const d = S.settings.weather?.data?.daily;
  if (!d) return [];
  return d.time.map((t, i) => ({ date: t, code: d.weather_code[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], rain: d.precipitation_sum[i] || 0, prob: d.precipitation_probability_max?.[i] }));
}
export function rainPast(n = 3) {
  const t = today(), from = addDays(t, -n);
  return days().filter(d => d.date >= from && d.date < t).reduce((a, d) => a + d.rain, 0);
}
export function rainNext(n = 2) {
  const t = today(), to = addDays(t, n - 1);
  return days().filter(d => d.date >= t && d.date <= to).reduce((a, d) => a + d.rain, 0);
}
export function nowText() {
  const w = S.settings.weather;
  const c = w?.data?.current;
  if (!c) return '';
  return `${wmo(c.weather_code)}, ${Math.round(c.temperature_2m)}°C`;
}
// Gợi ý thời tiết cho ca làm, chỉ khi số liệu còn mới (dưới 6 giờ)
export function autoForShift() {
  const w = S.settings.weather;
  if (!w || w.sample || Date.now() - w.at > 6 * 36e5) return '';
  return nowText();
}
