// Serve one isolated prototype and only its own static assets.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { once } from 'node:events';
export async function prototype(url) {
  let server, address;
  const entry = fs.realpathSync(url),
    root = path.dirname(entry);
  server = http
    .createServer((req, res) => {
      try {
        const file = fs.realpathSync(
          path.join(
            root,
            decodeURIComponent(new URL(req.url, 'http://localhost').pathname),
          ),
        );
        if (file !== entry && !file.startsWith(root + '/assets/'))
          throw Error();
        const types = {
          html: 'text/html; charset=utf-8',
          htm: 'text/html; charset=utf-8',
          css: 'text/css',
          js: 'text/javascript',
          svg: 'image/svg+xml',
          png: 'image/png',
          jpg: 'image/jpeg',
        };
        const type = types[file.split('.').pop()];
        if (!type) throw Error();
        res.setHeader(
          'Content-Security-Policy',
          "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'; form-action 'none'; frame-src 'none'",
        );
        res.setHeader('Content-Type', type);
        res.end(fs.readFileSync(file));
      } catch {
        res.writeHead(404);
        res.end();
      }
    })
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  address =
    'http://127.0.0.1:' +
    server.address().port +
    '/' +
    encodeURIComponent(path.basename(entry));
  return { server, address };
}
