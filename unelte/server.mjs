// npm run web: aceeași interfață în browser, pentru lucru la ea. Antetele pornesc motorul pe mai multe fire.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const TIP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname));
  try {
    const f = await readFile(join(process.argv[2] || 'dist/extensie', p === '/' ? 'index.html' : p));
    r.writeHead(200, { 'content-type': TIP[extname(p)] || (p === '/' ? 'text/html' : 'application/octet-stream'), 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' }).end(f);
  } catch { r.writeHead(404).end(); }
}).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
