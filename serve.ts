import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'game');
const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '127.0.0.1';

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const urlObj = new URL(req.url ?? '/', `http://${HOST}:${PORT}`);
  const rawPath = decodeURIComponent(urlObj.pathname === '/' ? '/index.html' : urlObj.pathname);
  const safePath = resolve(ROOT_DIR, '.' + normalize(rawPath));

  if (!safePath.startsWith(ROOT_DIR) || !existsSync(safePath) || !statSync(safePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const mime = MIME_BY_EXT[extname(safePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': 'no-store',
  });
  res.end(readFileSync(safePath));
});

server.listen(PORT, HOST, () => {
  console.log(`Stone & Storm — Twin Shrine Duel serving game/ at http://${HOST}:${PORT}`);
});
