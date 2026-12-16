/* The sync endpoint (/api/sync). No accounts: a long random personal code identifies the saved progress.
   The code itself is never stored, only its SHA-256 hash.
     GET  /api/sync?code=XXXX         -> {rev, updated, data}   (rev 0 and data null when nothing is saved yet)
     PUT  /api/sync {code, baseRev, data} -> {rev, updated}   or 409 {rev, updated, data} when another device saved first
   Used by netlify/functions/sync.mts in production and by server/dev-sync-plugin.ts in development. */

export interface BlobLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface Saved {
  rev: number;
  updated: number;
  data: Record<string, string> | null;
}

const MAX_BYTES = 4 * 1024 * 1024;
export const normalizeCode = (s: string) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const validCode = (c: string) => /^[A-Z0-9]{16}$/.test(c);

async function hash(code: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hila-sync:' + code));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function read(store: BlobLike, key: string): Promise<Saved> {
  const raw = await store.get(key);
  if (!raw) return { rev: 0, updated: 0, data: null };
  try {
    const o = JSON.parse(raw);
    return { rev: Number(o.rev) || 0, updated: Number(o.updated) || 0, data: o.data && typeof o.data === 'object' ? o.data : null };
  } catch {
    return { rev: 0, updated: 0, data: null };
  }
}

export async function handleSync(req: Request, store: BlobLike): Promise<Response> {
  try {
    if (req.method === 'GET') {
      const code = normalizeCode(new URL(req.url).searchParams.get('code') || '');
      if (!validCode(code)) return json({ error: 'bad code' }, 400);
      return json(await read(store, await hash(code)));
    }
    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > MAX_BYTES) return json({ error: 'too large' }, 413);
      const body = JSON.parse(text);
      const code = normalizeCode(body.code);
      if (!validCode(code)) return json({ error: 'bad code' }, 400);
      const data = body.data;
      if (!data || typeof data !== 'object' || Array.isArray(data) || Object.values(data).some(v => typeof v !== 'string'))
        return json({ error: 'bad data' }, 400);
      const key = await hash(code);
      const cur = await read(store, key);
      if (Number(body.baseRev) !== cur.rev) return json(cur, 409);
      const next: Saved = { rev: cur.rev + 1, updated: Date.now(), data };
      await store.set(key, JSON.stringify(next));
      return json({ rev: next.rev, updated: next.updated });
    }
    return json({ error: 'method not allowed' }, 405);
  } catch (e) {
    return json({ error: 'server error', detail: String(e).slice(0, 200) }, 500);
  }
}
