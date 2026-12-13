// Serves dist/ the way GitHub Pages serves a user site: /path/ -> path/index.html,
// /path -> 301 to /path/ when path is a directory, unknown paths -> 404.html with status 404.
import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = normalize(join(process.cwd(), 'dist'));
const port = Number(process.env.PORT ?? 4321);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon',
};

async function isFile(p) {
  try {
    return (await stat(p)).isFile();
  } catch {
    return false;
  }
}
async function isDir(p) {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = decodeURIComponent(url.pathname);
  const target = normalize(join(root, path));
  if (!target.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  let file = null;
  if (path.endsWith('/') && (await isFile(join(target, 'index.html')))) file = join(target, 'index.html');
  else if (await isFile(target)) file = target;
  else if (!path.endsWith('/') && (await isDir(target)) && (await isFile(join(target, 'index.html')))) {
    res.writeHead(301, { Location: path + '/' + url.search }).end();
    return;
  } else if (await isFile(target + '.html')) file = target + '.html';
  if (!file) {
    res.writeHead(404, { 'Content-Type': types['.html'] });
    res.end(await readFile(join(root, '404.html')));
    return;
  }
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(await readFile(file));
}).listen(port, '127.0.0.1', () => console.log(`serving dist on http://127.0.0.1:${port}`));
