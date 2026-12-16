/* All browser storage goes through this file.
   THE KEYS AND THE SHAPE OF THE DATA ARE THE SAME AS IN THE OLD SINGLE-FILE APP (v1–v30).
   Hila's existing progress lives under these keys: never rename them and never change the
   saved structure. New data gets a NEW key (like `sync` below). */

export const KEY = 'hila-premed-v1';

export const KEYS = {
  main: KEY, //            {cards:{topicId:[cardIdx]}, best:{topicId:pct}, wrong:{questionId:1}, answered, correct}
  lang: KEY + '-lang', //  'he' | 'en'   (plain string, not JSON)
  theme: KEY + '-theme', // 'light' | 'dark' (plain string, not JSON)
  dog: KEY + '-dog', //    Buddy: {mode:'on'|'off', snooze:ms, fx, fy}
  mix: KEY + '-mix', //    practice-exam setup {mode, sub, n, free, topics, only}
  games: KEY + '-games', // {best:{'topicId:kind:idx':pct}}
  exams: KEY + '-exams', // entrance exams {history:[], cur}
  plan: KEY + '-plan', //  my journey {done, pre, act, red, seen, wear, v}
  ui: KEY + '-ui', //      {closed:{sectionId:bool}, last:{id,tab}, hsub, htab, bk}
  srs: KEY + '-srs', //    spaced review {'c:topic:i' | 'q:questionId': {s, d}}
  mock: KEY + '-mock', //  timed mock exams {h:[{d,p,n,s,t}]}
  sync: KEY + '-sync', //  NEW in v31: sync code and last synced copy (this device only)
} as const;

export type StoreKey = keyof typeof KEYS;

/** keys that travel between devices with the personal sync code */
export const SYNCED: StoreKey[] = ['main', 'games', 'exams', 'plan', 'ui', 'srs', 'mock', 'mix'];

let memory: Record<string, string> = {}; // used when the browser blocks storage
let blocked = false;
try {
  const t = '__hila_test__';
  localStorage.setItem(t, '1');
  localStorage.removeItem(t);
} catch {
  blocked = true;
}
export const storageBlocked = () => blocked;

export function readRaw(key: string): string | null {
  if (blocked) return key in memory ? memory[key] : null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

type Listener = (key: string) => void;
const listeners = new Set<Listener>();
export const onWrite = (fn: Listener) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function writeRaw(key: string, value: string, opts?: { silent?: boolean }) {
  if (blocked) memory[key] = value;
  else {
    try {
      localStorage.setItem(key, value);
    } catch {
      memory[key] = value;
    }
  }
  if (!opts?.silent) listeners.forEach(l => l(key));
}

export function readJSON<T = unknown>(key: string): T | null {
  const raw = readRaw(key);
  if (raw == null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJSON(key: string, value: unknown, opts?: { silent?: boolean }) {
  writeRaw(key, JSON.stringify(value), opts);
}

export const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);

/** every key of the app that is currently saved (used by backup) */
export function allAppKeys(): string[] {
  if (blocked) return Object.keys(memory).filter(k => k.startsWith(KEY));
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(KEY)) out.push(k);
    }
  } catch {
    /* ignore */
  }
  return out;
}
