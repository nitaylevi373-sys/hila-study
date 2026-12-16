/* Hila's actions on the journey + the dogs' reactions. All writes go through the plan store
   (key 'hila-premed-v1-plan') with the same saved shape as the old app. */
import { useMemo } from 'react';
import { create } from 'zustand';
import { plan, progress, usePrefs } from '../../state/stores';
import { tr } from '../../lib/i18n';
import { petals } from '../../ui/kit';
import {
  applyPre, applyPreAll, applyRedeem, applyToggle, applyWear, CHEERS, dayStat, earned, isDone, isLocked, ITEM_BY_ID, itemPoints, levelOf,
  points, PTS, streak, today, type Ctx, type DogName, type PreGroupId,
} from './rules';

/* ---------- the dogs' reaction (hop + speech bubble + floating flower) ---------- */
export const useDogFx = create<{ n: number; msg: string; big: boolean }>(() => ({ n: 0, msg: '', big: false }));
export const dogSay = (msg: string, big: boolean) => useDogFx.setState(s => ({ n: s.n + 1, msg, big }));

/* ---------- everything the screens need, computed once per change ---------- */
export function useJourney() {
  const p = plan.use(s => s);
  const best = progress.use(s => s.best);
  const t = today();
  return useMemo(() => {
    const c: Ctx = { p, best, today: t };
    const pts = points(c);
    const lvl = levelOf(pts);
    return { c, pts, lvl, lvlNow: Math.max(p.seen.lvl || 0, lvl), st: streak(c), earned: earned(c) };
  }, [p, best, t]);
}

const ctxNow = (): Ctx => ({ p: plan.get(), best: progress.get().best, today: today() });

/** check or uncheck a lesson/task (the old jToggle) */
export function toggleItem(id: string) {
  const x = ITEM_BY_ID.get(id);
  if (!x) return;
  const c0 = ctxNow();
  if (isLocked(c0, x)) return;
  const was = isDone(c0, id);
  const dayBefore = dayStat(c0, x.d).full;
  plan.update(d => {
    applyToggle(d, id, c0.today);
  });
  if (was) return;
  const c1 = ctxNow();
  const dayNow = dayStat(c1, x.d).full;
  const party = dayNow && !dayBefore;
  const pts = itemPoints(c1, x) + (party && !x.task ? PTS.day : 0);
  const lang = usePrefs.getState().lang;
  const ch = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  dogSay(party ? tr(lang, `סיימת את כל היום! 🎉 +${pts}`, `You finished the whole day! 🎉 +${pts}`) : `${tr(lang, ch[0], ch[1])} 🌸 +${pts}`, party);
  if (party) petals(40);
}

export const togglePre = (b: string, k: string) =>
  plan.update(d => {
    applyPre(d, b + ':' + k);
  });
export const setPreGroup = (g: PreGroupId, on: boolean) =>
  plan.update(d => {
    applyPreAll(d, g, on);
  });
export function wear(dog: DogName, id: string) {
  const c = ctxNow();
  const e = earned(c);
  const lvl = Math.max(c.p.seen.lvl || 0, levelOf(points(c)));
  plan.update(d => {
    applyWear(d, dog, id, e, lvl);
  });
}
export function redeem(id: string) {
  if (plan.get().red[id]) return;
  plan.update(d => {
    applyRedeem(d, id, today());
  });
  petals(30);
}
