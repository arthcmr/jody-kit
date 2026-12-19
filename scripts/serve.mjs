// Tiny static server for built output (no dependencies). Serves one or more dir/port pairs; fails if a port is busy.
// Usage: node scripts/serve.mjs <dir> <port> [<dir> <port> ...]
import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.map': 'application/json',
  '.ico': 'image/x-icon',
};
// Extra headers, for example the extension CSP: SERVE_CSP="script-src 'self'; object-src 'self'"
const csp = process.env.SERVE_CSP;

function serve(dir, port) {
  const root = normalize(resolve(dir));
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = normalize(join(root, url));
    if (!file.startsWith(root)) return res.writeHead(403).end();
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      statSync(file);
    } catch {
      return res.writeHead(404).end('Not found');
    }
    const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' };
    if (csp) headers['Content-Security-Policy'] = csp;
    res.writeHead(200, headers);
    createReadStream(file).pipe(res);
  });
  server.on('error', (e) => {
    console.error(`serve: ${dir} on ${port} failed: ${e.message}`);
    process.exit(1);
  });
  server.listen(port, () => console.log(`Serving ${dir} on http://localhost:${port}`));
}

const args = process.argv.slice(2);
if (args.length < 2 || args.length % 2) {
  console.error('Usage: node scripts/serve.mjs <dir> <port> [<dir> <port> ...]');
  process.exit(1);
}
for (let i = 0; i < args.length; i += 2) serve(args[i], Number(args[i + 1]));
