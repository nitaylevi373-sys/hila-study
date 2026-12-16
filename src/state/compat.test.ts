/* Hila's progress from the old single-file app (v16–v30) must load unchanged in v31.
   This fills a fake browser storage with data in the old format, loads the stores, and checks
   that every saved field is still there and that nothing is rewritten just by opening the app. */
import { beforeAll, describe, expect, it } from 'vitest';

const OLD: Record<string, string> = {
  'hila-premed-v1': JSON.stringify({
    cards: { atom: [0, 2, 5], cellintro: [1] },
    best: { atom: 90, mendel: 64 },
    wrong: { 'atom-3': 1, 'x:atom-1': 1 },
    answered: 412,
    correct: 333,
    someOldField: { kept: true },
  }),
  'hila-premed-v1-lang': 'en',
  'hila-premed-v1-theme': 'dark',
  'hila-premed-v1-dog': JSON.stringify({ mode: 'off', fx: 0.2, fy: 0.7 }),
  'hila-premed-v1-mix': JSON.stringify({ mode: 'pick', sub: 'chem', n: 40, free: true, topics: ['atom', 'bonds'], only: 'wrong' }),
  'hila-premed-v1-games': JSON.stringify({ best: { 'atom:sort:0': 100 } }),
  'hila-premed-v1-exams': JSON.stringify({ history: [{ exam: 'kaunas', date: 1, pct: 80, pass: true, correct: 40, total: 50 }], cur: null }),
  'hila-premed-v1-plan': JSON.stringify({
    done: { 'l:ch:1.1': 1764900000000 },
    act: { '2026-12-05': 3 },
    red: {},
    pre: { 'ch:8.1': 1 },
    seen: { b: ['first'], lvl: 2 },
    wear: { leni: { hat: 'crown' } },
    v: 1,
  }),
  'hila-premed-v1-ui': JSON.stringify({ closed: { 'c29-ch-1': false }, last: { id: 'atom', tab: 'quiz' }, hsub: 'ch', bk: 5 }),
  'hila-premed-v1-srs': JSON.stringify({ 'q:atom-3': { s: 2, d: 1765000000000 } }),
  'hila-premed-v1-mock': JSON.stringify({ h: [{ d: 1, p: 75, n: 20, s: 'all', t: 900 }] }),
};

const box = new Map<string, string>();
let writes = 0;
beforeAll(() => {
  for (const [k, v] of Object.entries(OLD)) box.set(k, v);
  const g = globalThis as Record<string, unknown>;
  g.localStorage = {
    getItem: (k: string) => (box.has(k) ? box.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (!k.startsWith('__')) writes++;
      box.set(k, String(v));
    },
    removeItem: (k: string) => box.delete(k),
  };
  g.document = { documentElement: { lang: '', dir: '', setAttribute() {} } };
});

describe('old saved progress', () => {
  it('loads every store with all fields intact and writes nothing on open', async () => {
    const s = await import('./stores');
    const old = (k: string) => JSON.parse(OLD[k]);

    expect(s.progress.get()).toEqual(old('hila-premed-v1'));
    expect(s.games.get()).toEqual(old('hila-premed-v1-games'));
    expect(s.exams.get()).toEqual(old('hila-premed-v1-exams'));
    expect(s.plan.get()).toEqual(old('hila-premed-v1-plan'));
    expect(s.ui.get()).toEqual(old('hila-premed-v1-ui'));
    expect(s.srs.get()).toEqual(old('hila-premed-v1-srs'));
    expect(s.mockHistory.get()).toEqual(old('hila-premed-v1-mock'));
    expect(s.mix.get()).toEqual(old('hila-premed-v1-mix'));
    expect(s.dog.get()).toEqual(old('hila-premed-v1-dog'));
    expect(s.usePrefs.getState().lang).toBe('en');
    expect(s.usePrefs.getState().theme).toBe('dark');
    expect(writes).toBe(0);
  });

  it('keeps unknown fields when it saves an update', async () => {
    const s = await import('./stores');
    s.progress.update(p => {
      p.answered++;
    });
    const saved = JSON.parse(box.get('hila-premed-v1')!);
    expect(saved.answered).toBe(413);
    expect(saved.someOldField).toEqual({ kept: true });
    expect(saved.cards).toEqual({ atom: [0, 2, 5], cellintro: [1] });
  });

  it('repairs broken data without throwing', async () => {
    box.set('hila-premed-v1', '{not json');
    const s = await import('./stores');
    s.progress.reload();
    expect(s.progress.get()).toMatchObject({ cards: {}, best: {}, wrong: {}, answered: 0, correct: 0 });
  });
});
