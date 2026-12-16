/* Three-way merge of saved progress, used when two devices changed it since they last synced.
   base = the copy both devices last agreed on, local = this device, remote = the other device.
   Rules (chosen so progress is never lost):
   - a field only one side changed takes that side's value (also a deletion)
   - counters (answered, correct, act days) add up both sides' increases
   - other numbers both sides changed keep the larger one (best scores, times)
   - lists of plain values (known cards, seen badges) merge as sets
   - lists of records (exam history) merge without duplicates
   - anything else both sides changed: this device wins */

type J = unknown;
const isObj = (v: J): v is Record<string, J> => !!v && typeof v === 'object' && !Array.isArray(v);
const same = (a: J, b: J) => JSON.stringify(a) === JSON.stringify(b);
const isPrim = (v: J) => v === null || ['string', 'number', 'boolean'].includes(typeof v);

/** paths (from the root of one key) whose numbers are counters */
const COUNTERS = [/^answered$/, /^correct$/, /^act\.[^.]+$/];

export function merge3(base: J, local: J, remote: J, path = ''): J {
  if (same(local, remote)) return local;
  if (same(base, local)) return remote;
  if (same(base, remote)) return local;
  // both changed
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {};
    const out: Record<string, J> = {};
    const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
    keys.forEach(k => {
      const inL = k in local, inR = k in remote, inB = k in b;
      const p = path ? path + '.' + k : k;
      if (inL && inR) out[k] = merge3(b[k], local[k], remote[k], p);
      else if (inL) { if (!(inB && same(b[k], local[k]))) out[k] = local[k]; } //  remote deleted it: keep only if local changed it
      else if (inR) { if (!(inB && same(b[k], remote[k]))) out[k] = remote[k]; }
    });
    return out;
  }
  if (typeof local === 'number' && typeof remote === 'number') {
    if (COUNTERS.some(r => r.test(path))) {
      const b = typeof base === 'number' ? base : 0;
      return b + (local - b) + (remote - b);
    }
    return Math.max(local, remote);
  }
  if (Array.isArray(local) && Array.isArray(remote)) {
    const b = Array.isArray(base) ? base : [];
    if (local.every(isPrim) && remote.every(isPrim)) {
      const removed = new Set([...b.filter(x => !local.includes(x)), ...b.filter(x => !remote.includes(x))]);
      const out: J[] = [];
      [...local, ...remote].forEach(x => { if (!removed.has(x) && !out.includes(x)) out.push(x); });
      return out;
    }
    const seen = new Set(local.map(x => JSON.stringify(x)));
    const extra = remote.filter(x => !seen.has(JSON.stringify(x)) && !b.some(y => same(x, y)));
    return [...local, ...extra];
  }
  return local;
}

/** merges whole snapshots {storageKey: jsonString} */
export function mergeSnapshots(base: Record<string, string>, local: Record<string, string>, remote: Record<string, string>) {
  const out: Record<string, string> = {};
  const keys = new Set([...Object.keys(local), ...Object.keys(remote)]);
  const parse = (s: string | undefined) => {
    if (s == null) return undefined;
    try { return JSON.parse(s); } catch { return undefined; }
  };
  keys.forEach(k => {
    const l = local[k], r = remote[k], b = base[k];
    if (l === r || r == null) { if (l != null) out[k] = l; return; }
    if (l == null) { out[k] = r; return; }
    if (b === l) { out[k] = r; return; }
    if (b === r) { out[k] = l; return; }
    out[k] = JSON.stringify(merge3(parse(b), parse(l), parse(r)));
  });
  return out;
}
