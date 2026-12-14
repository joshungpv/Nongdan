// Máy chủ tĩnh nhỏ để thử app trên trình duyệt thật: node tests/serve.js rồi mở http://localhost:4173/Nongdan/
// App đặt dưới /Nongdan/ giống GitHub Pages.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const port = Number(process.env.PORT) || 4173;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.gs': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  if (!url.pathname.startsWith('/Nongdan/')) { res.writeHead(302, { Location: '/Nongdan/' }); res.end(); return; }
  let file = path.join(root, decodeURIComponent(url.pathname.slice('/Nongdan/'.length)));
  if (!file.startsWith(root) || file.includes(`${path.sep}node_modules`) || file.includes(`${path.sep}.git`)) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end('Không có'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, () => console.log(`Nongdan: http://localhost:${port}/Nongdan/`));
