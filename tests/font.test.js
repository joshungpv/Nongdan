// Phông chữ gói sẵn trong app: không tải từ Google, đủ tệp, service worker giữ sẵn để mở không cần mạng
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('index.html không còn gọi Google Fonts', () => {
  assert.doesNotMatch(read('index.html'), /fonts\.(googleapis|gstatic)\.com/);
});

test('app.css khai báo Be Vietnam Pro 4 độ đậm, phần chữ Việt và phần chữ Latin, tệp có thật', () => {
  const css = read('app.css');
  const urls = [...css.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map(m => m[1]);
  assert.equal(urls.length, 8);
  for (const w of [400, 500, 600, 700]) for (const s of ['vietnamese', 'latin']) assert.ok(urls.includes(`fonts/be-vietnam-pro-${w}-${s}.woff2`));
  for (const u of urls) assert.ok(fs.statSync(new URL('../' + u, import.meta.url)).size > 1000, u);
  assert.match(css, /U\+1EA0-1EF9/, 'phần chữ Việt có các chữ ạ…ỹ');
  assert.ok(fs.existsSync(new URL('../fonts/OFL.txt', import.meta.url)), 'kèm giấy phép');
});

test('service worker giữ sẵn mọi tệp phông và mọi tệp trong danh sách đều có thật', () => {
  const sw = read('sw.js');
  const assets = [...sw.match(/const ASSETS = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(a => a !== './');
  for (const a of assets) assert.ok(fs.existsSync(new URL('../' + a, import.meta.url)), a);
  assert.equal(assets.filter(a => a.startsWith('fonts/')).length, 8);
  assert.match(read('deploy/caddy.Dockerfile'), /COPY fonts /);
});
