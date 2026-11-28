// 만든 것을 그냥 보기만 하는 서버.  node serve.mjs  →  http://127.0.0.1:4321
// BASE 가 있으면(하위 경로 배포) 그 경로로도, 없이도 열리게 한다.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE } from './site.config.mjs';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length) || '/';
  let f = path.join(DIST, p);
  if (!f.startsWith(DIST)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { f = path.join(DIST, '404.html'); res.statusCode = 404; }
  res.setHeader('content-type', TYPE[path.extname(f)] || 'application/octet-stream');
  res.end(fs.readFileSync(f));
}).listen(4321, '127.0.0.1', () => console.log(`http://127.0.0.1:4321${BASE}/`));
