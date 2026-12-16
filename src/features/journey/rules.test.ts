/* The journey rules must behave exactly like the old app (v30). These tests run the OLD code from
   legacy/index-v30.html side by side with rules.ts on many random saved states and compare. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlanState } from '../../state/stores';
import {
  addDays, ALL, applyPre, applyPreAll, applyToggle, applyWear, basket, BADGES, check, earned, FIRST, FIRST_OF, itemsOf, JPLAN, LAST, LESSONS,
  levelOf, pct, plantKind, points, PRE_GROUPS, R1, R2, streak, wearSvg, type Ctx, type DogName,
} from './rules';

const LEGACY = new URL('../../../legacy/index-v30.html', import.meta.url);
const hasLegacy = existsSync(LEGACY);

/* a tiny pseudo-random generator so failures are reproducible */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const blank = (): PlanState => ({ done: {}, act: {}, red: {}, pre: {}, seen: { b: [], lvl: 0 }, wear: { leo: { body: 'stripes' }, leni: { body: 'coatRed' }, buddy: { body: 'coatBrown' } }, v: 1 });

function randomState(r: () => number) {
  const p = blank();
  const density = r();
  ALL.forEach(x => {
    if (r() < density) p.done[x.id] = 1;
  });
  Object.keys(FIRST_OF).forEach(k => {
    if (r() < density / 3) p.pre[k] = 1;
  });
  for (let d = addDays(FIRST, -3); d <= addDays(LAST, 3); d = addDays(d, 1)) if (r() < 0.75) p.act[d] = 1 + Math.floor(r() * 3);
  BADGES.forEach(b => {
    if (r() < 0.15) p.seen.b.push(b.id);
  });
  p.seen.lvl = Math.floor(r() * 4);
  const best: Record<string, number> = {};
  LESSONS.forEach(x => {
    if (x.topic && r() < 0.5) best[x.topic] = Math.floor(r() * 101);
  });
  const span = JPLAN.length + 10;
  const today = addDays(FIRST, Math.floor(r() * span) - 5);
  return { p, best, today };
}

/* runs the old journey script with tiny stand-ins for the browser */
function legacy(state: PlanState, best: Record<string, number>, today: string) {
  const html = readFileSync(LEGACY, 'utf8').split('\n');
  const code = html.slice(8447, 8909).join('\n'); // lines 8448–8909: the whole v13–v30 journey script
  const el = () => ({ innerHTML: '', firstElementChild: {}, className: '', id: '' });
  const doc = { createElement: el, body: { appendChild() {} }, getElementById: (id: string) => (id === 'jpop' ? {} : null), querySelector: () => null, querySelectorAll: () => [] };
  const store = { getItem: () => JSON.stringify(state), setItem() {} };
  const fn = new Function(
    'localStorage', 'document', 'window', 'S', 'LANG', 'esc', 'petals', 'go', 'app',
    code + '\n;return {jPoints, jLevel, jStreak, jEarned, jBasket, jPct, JR1, JR2, JALL, jCheck, jToggle, jPre, jPreAll, jWear, jWearSvg, jLvlNow, jPlantKind, getJS: () => JS, getQ: () => JPOPQ};',
  );
  return fn(store, doc, { JTODAY: today }, { best }, 'he', (s: string) => s, () => {}, () => {}, {});
}

describe.skipIf(!hasLegacy)('journey rules = the old app', () => {
  it('builds the same items (ids, names, topics)', () => {
    const L = legacy(blank(), {}, FIRST);
    expect(ALL.map(x => [x.id, x.task ? '' : x.name, x.task ? '' : x.topic])).toEqual(
      L.JALL.map((x: { id: string; task?: boolean; name?: string; topic?: string | null }) => [x.id, x.task ? '' : x.name, x.task ? '' : x.topic]),
    );
    expect(R1.length).toBe(L.JR1.length);
    expect(R2.length).toBe(L.JR2.length);
    for (let i = 0; i < 200; i++) expect(plantKind(i)).toBe(L.jPlantKind(i));
  });

  it('computes points, level, streak, badges, basket and rounds the same way', () => {
    const r = rng(7);
    for (let n = 0; n < 150; n++) {
      const { p, best, today } = randomState(r);
      const L = legacy(structuredClone(p), best, today);
      const c: Ctx = { p, best, today };
      expect(points(c)).toBe(L.jPoints());
      expect(levelOf(points(c))).toBe(L.jLevel(L.jPoints()));
      expect(streak(c)).toEqual(L.jStreak());
      expect([...earned(c)].sort()).toEqual([...L.jEarned()].sort());
      expect(basket(c).map(x => x.id)).toEqual(L.jBasket().map((x: { id: string }) => x.id));
      expect(pct(c, R1)).toBe(L.jPct(L.JR1));
      expect(pct(c, R2)).toBe(L.jPct(L.JR2));
    }
  });

  it('celebrates the same things and saves the same seen values', () => {
    const r = rng(11);
    for (let n = 0; n < 120; n++) {
      const { p, best, today } = randomState(r);
      const L = legacy(structuredClone(p), best, today);
      const res = check({ p, best, today });
      L.jCheck();
      const q = L.getQ() as { e: string; m: string; v?: number }[];
      expect(res.pops.length).toBe(q.length);
      res.pops.forEach((pop, i) => {
        expect(pop.type === 'voucher').toBe(!!q[i].v);
        if (pop.type === 'level') expect(q[i].e).toBe('🌟');
      });
      const js = L.getJS();
      if (res.seen) {
        expect(res.seen.b).toEqual(js.seen.b);
        expect(res.seen.lvl).toBe(js.seen.lvl);
      } else {
        expect(js.seen.b).toEqual(p.seen.b);
        expect(js.seen.lvl).toBe(p.seen.lvl);
      }
    }
  });

  it('checks, unchecks, pre-marks and dresses with the same saved result', () => {
    const r = rng(23);
    for (let n = 0; n < 40; n++) {
      const { p, best, today } = randomState(r);
      const L = legacy(structuredClone(p), best, today);
      const mine = structuredClone(p);
      for (let k = 0; k < 25; k++) {
        const roll = r();
        if (roll < 0.6) {
          const x = ALL[Math.floor(r() * ALL.length)];
          L.jToggle(x.id);
          applyToggle(mine, x.id, today, 1);
        } else if (roll < 0.8) {
          const keys = Object.keys(FIRST_OF);
          const [b, kk] = keys[Math.floor(r() * keys.length)].split(':');
          L.jPre(b, kk);
          applyPre(mine, b + ':' + kk, 1);
        } else if (roll < 0.9) {
          const g = PRE_GROUPS[Math.floor(r() * PRE_GROUPS.length)];
          const on = r() < 0.5;
          L.jPreAll(g.id, on);
          applyPreAll(mine, g.id, on, 1);
        } else {
          const dog = (['leo', 'leni', 'buddy'] as DogName[])[Math.floor(r() * 3)];
          const items = ['stripes', 'coatRed', 'santa', 'antlers', 'sweater', 'shades', 'flowers', 'crown'];
          const id = items[Math.floor(r() * items.length)];
          const c: Ctx = { p: mine, best, today };
          L.jWear(dog, id);
          applyWear(mine, dog, id, earned(c), Math.max(mine.seen.lvl || 0, levelOf(points(c))));
        }
        const js = L.getJS();
        expect(Object.keys(mine.done).sort()).toEqual(Object.keys(js.done).sort());
        expect(Object.keys(mine.pre).sort()).toEqual(Object.keys(js.pre).sort());
        expect(mine.act).toEqual(js.act);
        expect(mine.wear).toEqual(js.wear);
        // the old jToggle/jPre also run jCheck, which updates seen
        mine.seen = structuredClone(js.seen);
      }
      const c: Ctx = { p: mine, best, today };
      (['leo', 'leni', 'buddy'] as DogName[]).forEach(d => expect(wearSvg(mine, d, earned(c), Math.max(mine.seen.lvl, levelOf(points(c))))).toBe(L.jWearSvg(d)));
    }
  });
});

describe('journey rules', () => {
  it('keeps the saved item ids', () => {
    expect(itemsOf(JPLAN[0]).map(x => x.id)).toEqual(['2026-12-08:ch:8.1', '2026-12-08:ch:8.2', '2026-12-08:ch:8.3', '2026-12-08:bi:5.1', '2026-12-08:bi:5.2']);
    expect(ALL.some(x => x.id === '2026-12-13:task')).toBe(true);
    expect(FIRST_OF['ch:8.1']).toBe('2026-12-08:ch:8.1');
  });
  it('locks the exam task until its day', () => {
    const p = blank();
    expect(applyToggle(p, '2026-12-27:task', '2026-12-20')).toBe(false);
    expect(p.done['2026-12-27:task']).toBeUndefined();
    expect(applyToggle(p, '2026-12-27:task', '2026-12-27')).toBe(true);
    expect(p.done['2026-12-27:task']).toBeTruthy();
    expect(p.act['2026-12-27']).toBe(1);
  });
  it('gives the 70% bonus only for a done lesson', () => {
    const x = LESSONS[0];
    const p = blank();
    const best = { [x.topic as string]: 70 };
    expect(points({ p, best, today: FIRST })).toBe(0);
    p.done[x.id] = 1;
    expect(points({ p, best, today: FIRST })).toBe(10 + 15);
  });
  it('bridges one missed day a week with the joker', () => {
    const p = blank();
    ['2026-12-14', '2026-12-15', '2026-12-17', '2026-12-18'].forEach(d => (p.act[d] = 1));
    expect(streak({ p, best: {}, today: '2026-12-18' })).toEqual({ s: 4, joker: 0 });
    expect(streak({ p, best: {}, today: '2026-12-19' })).toEqual({ s: 4, joker: 0 });
  });
});
