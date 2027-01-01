import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon',
};

/** Serves a folder the way GitHub Pages does: gzip, index.html, and 404.html for anything missing. */
export async function serve(root) {
  const server = createServer(async (req, res) => {
    let path = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    let status = 200;
    try {
      if ((await stat(path)).isDirectory()) path = join(path, 'index.html');
      await stat(path);
    } catch {
      status = 404;
      path = join(root, '404.html');
    }
    const body = await readFile(path).catch(() => Buffer.from('Not found'));
    const type = types[extname(path)] ?? 'application/octet-stream';
    const zip = /text|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(status, { 'content-type': type, 'cache-control': 'max-age=600', ...(zip && { 'content-encoding': 'gzip' }) });
    res.end(zip ? gzipSync(body) : body);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
