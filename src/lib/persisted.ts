import { create } from 'zustand';
import { KEYS, readJSON, writeJSON, type StoreKey } from './storage';

/* A small store bound to one storage key. `normalize` repairs missing or broken fields
   (exactly like the old app did on load) but keeps every field it does not know about. */
export interface Persisted<T> {
  use: <S>(select: (v: T) => S) => S;
  get: () => T;
  update: (fn: (draft: T) => T | void) => void;
  reload: () => void;
}

const reloaders = new Map<StoreKey, () => void>();
/** re-read every store from storage (after a sync or a restore) */
export const reloadAll = () => reloaders.forEach(r => r());

export function persisted<T>(name: StoreKey, normalize: (raw: unknown) => T): Persisted<T> {
  const key = KEYS[name];
  const store = create<{ v: T }>(() => ({ v: normalize(readJSON(key)) }));
  const api: Persisted<T> = {
    use: select => store(s => select(s.v)),
    get: () => store.getState().v,
    update: fn => {
      const draft = structuredClone(store.getState().v);
      const res = fn(draft);
      const next = (res === undefined ? draft : res) as T;
      writeJSON(key, next);
      store.setState({ v: next });
    },
    reload: () => store.setState({ v: normalize(readJSON(key)) }),
  };
  reloaders.set(name, api.reload);
  return api;
}
