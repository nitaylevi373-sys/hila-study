/* In development (npm run dev) /api/sync is served by Vite itself, saving to .dev-sync/ in this folder,
   with the same logic the Netlify Function uses in production. */
import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { handleSync } from './sync-core';

export function devSyncServer(): Plugin {
  const dir = path.resolve('.dev-sync');
  const store = {
    async get(key: string) {
      const p = path.join(dir, key + '.json');
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    },
    async set(key: string, value: string) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, key + '.json'), value);
    },
  };
  const middleware = (req: any, res: any, next: () => void) => {
    if (!req.url || !req.url.startsWith('/api/sync')) return next();
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', async () => {
      const body = chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;
      const request = new Request('http://localhost' + req.url, { method: req.method, body: req.method === 'GET' ? undefined : body });
      const out = await handleSync(request, store);
      res.statusCode = out.status;
      out.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(await out.text());
    });
  };
  return {
    name: 'dev-sync-server',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
