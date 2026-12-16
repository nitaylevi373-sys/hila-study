/* Sync between devices with a personal code (no username, no password).
   Each device keeps working from its own storage as before; when a code is set, the saved progress is
   also sent to /api/sync after every change, and fetched again when the app opens or comes back to the front.
   If two devices changed things in between, merge.ts combines them so no progress is lost. */
import { create } from 'zustand';
import { mergeSnapshots } from './merge';
import { reloadAll } from './persisted';
import { KEYS, SYNCED, onWrite, readJSON, readRaw, writeJSON, writeRaw } from './storage';

interface SyncSaved {
  code: string;
  rev: number;
  base: Record<string, string>; // the copy last agreed with the server
  at: number; //                    last successful sync
}

type Status = 'off' | 'idle' | 'syncing' | 'offline' | 'error';
export const useSync = create<{ code: string | null; status: Status; at: number; error: string }>(() => {
  const s = readJSON<SyncSaved>(KEYS.sync);
  return { code: s?.code || null, status: s?.code ? 'idle' : 'off', at: s?.at || 0, error: '' };
});

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => ALPHABET[b % 32]).join('');
export const normalizeCode = (s: string) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const formatCode = (c: string) => normalizeCode(c).replace(/(.{4})(?=.)/g, '$1-');
export const isValidCode = (c: string) => /^[A-Z0-9]{16}$/.test(normalizeCode(c));

const syncedKeys = SYNCED.map(k => KEYS[k] as string);
const getSaved = () => readJSON<SyncSaved>(KEYS.sync);
const setSaved = (s: SyncSaved | null) => {
  if (s) writeJSON(KEYS.sync, s, { silent: true });
  else {
    try { localStorage.removeItem(KEYS.sync); } catch { /* ignore */ }
  }
};

function snapshot() {
  const out: Record<string, string> = {};
  syncedKeys.forEach(k => {
    const v = readRaw(k);
    if (v != null) out[k] = v;
  });
  return out;
}
function apply(data: Record<string, string>) {
  let changed = false;
  syncedKeys.forEach(k => {
    if (data[k] != null && data[k] !== readRaw(k)) {
      writeRaw(k, data[k], { silent: true });
      changed = true;
    }
  });
  if (changed) reloadAll();
}
const same = (a: Record<string, string>, b: Record<string, string>) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort());

let busy: Promise<void> | null = null;
let again = false;

async function request(method: 'GET' | 'PUT', code: string, body?: unknown) {
  const res = await fetch(method === 'GET' ? `/api/sync?code=${encodeURIComponent(code)}` : '/api/sync', {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

/** one full round: fetch, merge, save locally, send back if needed */
async function round() {
  const saved = getSaved();
  if (!saved) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useSync.setState({ status: 'offline' });
    return;
  }
  useSync.setState({ status: 'syncing', error: '' });
  let { rev, base } = saved;
  for (let attempt = 0; attempt < 4; attempt++) {
    const remote = await request('GET', saved.code);
    if (remote.status !== 200) throw new Error('get ' + remote.status);
    const rData: Record<string, string> = remote.json.data || {};
    let local = snapshot();
    if (remote.json.rev !== rev) {
      // the other device saved since our last sync: combine
      const merged = mergeSnapshots(base, local, rData);
      apply(merged);
      local = snapshot();
      rev = remote.json.rev;
      base = rData;
    }
    if (same(local, base)) {
      setSaved({ code: saved.code, rev, base, at: Date.now() });
      useSync.setState({ status: 'idle', at: Date.now() });
      return;
    }
    const put = await request('PUT', saved.code, { code: saved.code, baseRev: rev, data: local });
    if (put.status === 200) {
      setSaved({ code: saved.code, rev: put.json.rev, base: local, at: Date.now() });
      useSync.setState({ status: 'idle', at: Date.now() });
      return;
    }
    if (put.status !== 409) throw new Error('put ' + put.status);
    // someone saved in between: go round again
  }
  throw new Error('busy');
}

export function syncNow(): Promise<void> {
  if (!getSaved()) return Promise.resolve();
  if (busy) {
    again = true;
    return busy;
  }
  busy = round()
    .catch(e => {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      useSync.setState({ status: offline ? 'offline' : 'error', error: String(e?.message || e) });
    })
    .finally(() => {
      busy = null;
      if (again) {
        again = false;
        schedule(500);
      }
    });
  return busy;
}

let timer: ReturnType<typeof setTimeout> | null = null;
function schedule(ms = 2500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    syncNow();
  }, ms);
}

/** start a new code on this device (its progress goes up first) */
export async function createSync() {
  const code = newCode();
  setSaved({ code, rev: 0, base: {}, at: 0 });
  useSync.setState({ code, status: 'idle' });
  await syncNow();
  return code;
}

/** connect this device to an existing code; both sides' progress is combined */
export async function joinSync(input: string) {
  const code = normalizeCode(input);
  if (!isValidCode(code)) throw new Error('bad code');
  const r = await request('GET', code);
  if (r.status !== 200) throw new Error('server ' + r.status);
  if (!r.json.rev) throw new Error('unknown code');
  setSaved({ code, rev: 0, base: {}, at: 0 });
  useSync.setState({ code, status: 'idle' });
  await syncNow();
}

export function stopSync() {
  setSaved(null);
  useSync.setState({ code: null, status: 'off', at: 0, error: '' });
}

let started = false;
export function startSyncLoop() {
  if (started) return;
  started = true;
  onWrite(k => {
    if (syncedKeys.includes(k) && getSaved()) schedule();
  });
  const wake = () => {
    if (document.visibilityState === 'visible') syncNow();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && timer) {
      clearTimeout(timer);
      timer = null;
      syncNow();
    } else wake();
  });
  addEventListener('online', wake);
  setInterval(wake, 2 * 60 * 1000);
  syncNow();
}
