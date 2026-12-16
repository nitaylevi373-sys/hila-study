/* "המסע שלי" – the rules of the study-plan game, ported 1:1 from the old app (v13–v30).
   Everything here is pure: it reads the saved plan state (PlanState, key 'hila-premed-v1-plan')
   and the quiz best scores of the main progress, and never changes their shape.
   Item ids ('2026-12-08:ch:8.1', '2026-12-13:task'), 'pre' keys ('ch:8.1'), 'act' days and
   seen.{b,lvl,g} are exactly the old ones. */
import planJson from '../../content/journey/plan.json';
import config from '../../content/journey/config.json';
import vouchersJson from '../../content/journey/vouchers.json';
import wardrobeJson from '../../content/journey/wardrobe.json';
import course from '../../content/course.json';
import type { PlanState } from '../../state/stores';

declare global {
  interface Window {
    /** for testing: pretend today is this ISO day */
    JTODAY?: string;
  }
}

/* ---------- data ---------- */
export type Branch = 'ch' | 'bi' | 'ap';
export type Kind = 'light' | 'full' | 'exam' | 'mock' | 'review';
export type DogName = 'leo' | 'leni' | 'buddy';
export interface PlanDay { d: string; k: Kind; r: number; ch?: string[]; bi?: string[]; ap?: string[]; n?: string; ne?: string }
export interface Lesson { id: string; d: string; task: false; b: Branch; k: string; name: string; topic: string | null }
export interface Task { id: string; d: string; task: true; kind: Kind }
export type Item = Lesson | Task;
export interface Voucher { id: string; e: string; t: string; te: string; note?: string; notee?: string; when: string }
export interface WearItem { id: string; slot: 'body' | 'neck' | 'face' | 'hat'; e: string; he: string; en: string; dogs: 'all' | string[]; unlock: { start?: number; lvl?: number; badge?: string }; svg: string }

export const JPLAN = planJson as PlanDay[];
export const KINDS = config.kinds as unknown as Record<Kind, [string, string, string]>;
export const TASKS = config.tasks as unknown as Record<string, [string, string]>;
export const EXAMS: string[] = config.exams;
export const PTS = config.points as { lesson: number; task: number; exam: number; day: number; quiz: number };
export const LEVELS = config.levels as unknown as [number, string, string][];
export const CHEERS = config.cheers as unknown as [string, string][];
export const FLOWERS = config.flowers as unknown as [string, string, string][];
export const DOG_NAMES = config.dogNames as unknown as Record<DogName, [string, string]>;
export const DOGS: DogName[] = ['leo', 'leni', 'buddy'];
export const VOUCHERS = vouchersJson as Voucher[];
export const WARDROBE = wardrobeJson as WearItem[];
export const SUBJ = course.subjects as Record<Branch, { h: string; e: string; i: string }>;
const NAMES = course.names as Record<string, Record<string, string>>;
const LESSON_TOPIC = course.lessons as Record<string, Record<string, string>>;

/* ---------- dates (local time, 'YYYY-MM-DD') ---------- */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (s: string, n: number) => {
  const d = toDate(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const diffDays = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 864e5);
export const today = () => (typeof window !== 'undefined' && window.JTODAY) || iso(new Date());
export const fmt = (s: string) => {
  const d = toDate(s);
  return `${d.getDate()}.${d.getMonth() + 1}`;
};
const WD_HE = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const WD_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WDS_HE = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const WDS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
export const weekday = (s: string, en: boolean) => (en ? WD_EN : WD_HE)[toDate(s).getDay()];
export const weekdayShort = (s: string, en: boolean) => (en ? WDS_EN : WDS_HE)[toDate(s).getDay()];
/** the Sunday that starts the week of s */
export const weekOf = (s: string) => addDays(s, -toDate(s).getDay());

export const BY_DAY: Record<string, PlanDay> = {};
JPLAN.forEach(p => (BY_DAY[p.d] = p));
export const FIRST = JPLAN[0].d;
export const LAST = JPLAN[JPLAN.length - 1].d;

/* ---------- items of a day ---------- */
export function itemsOf(p: PlanDay | undefined): Item[] {
  if (!p) return [];
  const out: Item[] = [];
  (['ch', 'bi', 'ap'] as Branch[]).forEach(b =>
    (p[b] || []).forEach(k => out.push({ id: `${p.d}:${b}:${k}`, d: p.d, task: false, b, k, name: NAMES[b]?.[k] ?? k, topic: LESSON_TOPIC[b]?.[k] || null })),
  );
  if (!out.length) out.push({ id: `${p.d}:task`, d: p.d, task: true, kind: p.k });
  return out;
}
export const ALL: Item[] = JPLAN.flatMap(itemsOf);
export const LESSONS: Lesson[] = ALL.filter((x): x is Lesson => !x.task);
export const ITEM_BY_ID = new Map(ALL.map(x => [x.id, x]));

/* lessons she already knew: pre['ch:8.1'] counts the FIRST scheduled occurrence of that lesson as done */
export const PRE_KEY_OF: Record<string, string> = {}; // item id -> 'ch:8.1' (first occurrence only)
export const FIRST_OF: Record<string, string> = {}; //  'ch:8.1' -> item id of its first occurrence
LESSONS.forEach(x => {
  const k = x.b + ':' + x.k;
  if (!FIRST_OF[k]) {
    FIRST_OF[k] = x.id;
    PRE_KEY_OF[x.id] = k;
  }
});
export const R1 = LESSONS.filter(x => x.d <= '2026-12-26');
export const R2 = LESSONS.filter(x => x.d >= '2026-12-28');

/* ---------- state-dependent rules ---------- */
export interface Ctx {
  p: PlanState;
  best: Record<string, number>;
  today: string;
}

export const isDone = (c: Ctx, id: string) => !!c.p.done[id] || !!(PRE_KEY_OF[id] && c.p.pre[PRE_KEY_OF[id]]);
const bestOf = (c: Ctx, t: string | null) => (t && c.best ? c.best[t] : undefined);
/** the ⭐ bonus: the lesson is done AND its topic's best practice score is 70%+ */
export const hasBonus = (c: Ctx, x: Item) => !x.task && isDone(c, x.id) && !!x.topic && (bestOf(c, x.topic) ?? -1) >= 70;

export function dayStat(c: Ctx, d: string) {
  const it = itemsOf(BY_DAY[d]);
  const n = it.length, k = it.filter(x => isDone(c, x.id)).length;
  return { it, n, k, full: n > 0 && k === n };
}
/** flowers for one checked item (without the full-day bonus) */
export const itemPoints = (c: Ctx, x: Item) => (x.task ? (x.kind === 'exam' ? PTS.exam : PTS.task) : PTS.lesson) + (hasBonus(c, x) ? PTS.quiz : 0);
export const taskPoints = (x: Task) => (x.kind === 'exam' ? PTS.exam : PTS.task);

export function points(c: Ctx) {
  let p = 0;
  ALL.forEach(x => {
    if (isDone(c, x.id)) p += itemPoints(c, x);
  });
  JPLAN.forEach(d => {
    if ((d.ch || d.bi || d.ap) && dayStat(c, d.d).full) p += PTS.day;
  });
  return p;
}
export function levelOf(pts: number) {
  let i = 0;
  LEVELS.forEach((l, k) => {
    if (pts >= l[0]) i = k;
  });
  return i;
}
/** the level shown in the wardrobe: never goes down once reached */
export const levelNow = (c: Ctx) => Math.max(c.p.seen.lvl || 0, levelOf(points(c)));

/** a forgiving streak: one missed day a week is bridged by the weekly joker */
export function streak(c: Ctx) {
  const t = c.today, act = c.p.act, used: Record<string, 1> = {};
  let d = act[t] ? t : addDays(t, -1), s = 0, guard = 0;
  while (guard++ < 400) {
    if (act[d]) {
      s++;
      d = addDays(d, -1);
      continue;
    }
    const w = weekOf(d), prev = addDays(d, -1);
    if (!used[w] && act[prev] && s > 0) {
      used[w] = 1;
      d = prev;
      continue;
    }
    break;
  }
  return { s, joker: used[weekOf(t)] ? 0 : 1 };
}
export const pct = (c: Ctx, list: Item[]) => (list.length ? Math.round((100 * list.filter(x => isDone(c, x.id)).length) / list.length) : 0);

/* ---------- badges ---------- */
export interface Badge { id: string; e: string; h: string; en: string; c: (c: Ctx, st: { s: number }) => boolean }
export const BADGES: Badge[] = [
  { id: 'first', e: '🌱', h: 'צעד ראשון', en: 'First step', c: c => ALL.some(x => isDone(c, x.id)) },
  { id: 'day1', e: '☀️', h: 'יום מושלם ראשון', en: 'First perfect day', c: c => JPLAN.some(d => dayStat(c, d.d).full) },
  { id: 's3', e: '🔥', h: '3 ימים ברצף', en: '3-day streak', c: (_, st) => st.s >= 3 },
  { id: 'org', e: '🧪', h: 'אלופת האורגנית', en: 'Organic champion', c: c => LESSONS.filter(x => x.d <= '2026-12-12' && x.b === 'ch').every(x => isDone(c, x.id)) },
  { id: 'gen', e: '🧬', h: 'מלכת הגנטיקה', en: 'Genetics queen', c: c => LESSONS.filter(x => x.d <= '2026-12-12' && x.b === 'bi').every(x => isDone(c, x.id)) },
  { id: 'mock', e: '✍️', h: 'מבחן דמה ראשון', en: 'First mock exam', c: c => ALL.some(x => x.task && x.kind === 'mock' && isDone(c, x.id)) },
  { id: 'e1', e: '🎯', h: 'גיבורת 13.12', en: '13.12 hero', c: c => isDone(c, '2026-12-13:task') },
  { id: 's7', e: '🔥', h: 'שבוע ברצף', en: '7-day streak', c: (_, st) => st.s >= 7 },
  { id: 'r1half', e: '🌗', h: 'חצי מסבב 1', en: 'Halfway through round 1', c: c => pct(c, R1) >= 50 },
  { id: 'quiz10', e: '⭐', h: '10 שיעורים עם 70%+ בתרגול', en: '10 lessons with 70%+ in practice', c: c => LESSONS.filter(x => hasBonus(c, x)).length >= 10 },
  { id: 'r1', e: '🏅', h: 'סבב 1 הושלם', en: 'Round 1 complete', c: c => pct(c, R1) === 100 },
  { id: 'e2', e: '🎯', h: 'גיבורת 27.12', en: '27.12 hero', c: c => isDone(c, '2026-12-27:task') },
  { id: 's14', e: '💫', h: 'שבועיים ברצף', en: '14-day streak', c: (_, st) => st.s >= 14 },
  { id: 'r2', e: '🏆', h: 'סבב 2 הושלם', en: 'Round 2 complete', c: c => pct(c, R2) === 100 },
  { id: 'e3', e: '🎀', h: 'מבחן הקבלה!', en: 'The entrance exam!', c: c => isDone(c, '2027-01-21:task') },
];
export const badgeById = (id: string | undefined) => BADGES.find(b => b.id === id);

/** badges once earned stay earned (seen.b), plus every badge whose condition holds now */
export function earned(c: Ctx) {
  const st = streak(c);
  const set = new Set<string>(c.p.seen.b);
  BADGES.forEach(b => {
    if (b.c(c, st)) set.add(b.id);
  });
  return set;
}

/* ---------- garden ---------- */
export const GARDEN_STEP = 25, GARDEN_MAX = 160;
export const plantKind = (i: number) => FLOWERS[(i * 5 + (i >> 2)) % 4][0];
export const plantCount = (pts: number) => Math.min(GARDEN_MAX, Math.floor(pts / GARDEN_STEP));

/* ---------- wardrobe ---------- */
export const itemOpen = (it: WearItem, earnedSet: Set<string>, lvl: number) => {
  const u = it.unlock || {};
  return !!(u.start || (u.lvl != null && lvl >= u.lvl) || (u.badge && earnedSet.has(u.badge)));
};
export const fits = (it: WearItem, dog: string) => it.dogs === 'all' || (Array.isArray(it.dogs) && it.dogs.includes(dog));
/** what the dog wears right now, as SVG drawn on top of her (body, neck, face, hat) */
export function wearSvg(p: PlanState, dog: DogName, earnedSet: Set<string>, lvl: number) {
  const w = (p.wear && p.wear[dog]) || {};
  return (['body', 'neck', 'face', 'hat'] as const)
    .map(sl => {
      const it = WARDROBE.find(x => x.id === w[sl]);
      return it && it.slot === sl && fits(it, dog) && itemOpen(it, earnedSet, lvl) ? it.svg : '';
    })
    .join('');
}
/** items that open between level `from` (exclusive) and `to`, or with one of `badges` */
export const newItems = (from: number, to: number, badges: string[]) =>
  WARDROBE.filter(it => {
    const u = it.unlock || {};
    return (u.lvl != null && u.lvl > from && u.lvl <= to) || (!!u.badge && badges.includes(u.badge));
  });

/* ---------- celebrations (the old jCheck) ---------- */
export type Pop = { type: 'badge'; id: string } | { type: 'voucher'; id: string } | { type: 'level'; lvl: number; from: number };
/** what to celebrate now, and the new seen values to save (null = nothing new) */
export function check(c: Ctx): { pops: Pop[]; seen: { b: string[]; lvl: number } | null } {
  const e = earned(c);
  const news = [...e].filter(id => !c.p.seen.b.includes(id));
  const lvl = levelOf(points(c));
  const pops: Pop[] = [];
  news.forEach(id => {
    if (!badgeById(id)) return;
    pops.push({ type: 'badge', id });
    VOUCHERS.filter(v => v.when === id).forEach(v => pops.push({ type: 'voucher', id: v.id }));
  });
  if (lvl > c.p.seen.lvl) pops.push({ type: 'level', lvl, from: c.p.seen.lvl });
  const seen = news.length || lvl > c.p.seen.lvl ? { b: [...e], lvl: Math.max(c.p.seen.lvl, lvl) } : null;
  return { pops, seen };
}

/* ---------- day helpers ---------- */
export const curDay = (t: string) => (t < FIRST ? FIRST : t > LAST ? LAST : t);
/** unchecked lessons and non-exam tasks from past days */
export const basket = (c: Ctx): Item[] =>
  (LESSONS.filter(x => x.d < c.today && !isDone(c, x.id)) as Item[]).concat(ALL.filter(x => x.task && x.kind !== 'exam' && x.d < c.today && !isDone(c, x.id)));
export function nextExam(t: string) {
  const e = EXAMS.find(x => x >= t);
  return e ? { d: e, n: diffDays(t, e) } : null;
}
/** an exam task can only be checked from its day on */
export const isLocked = (c: Ctx, x: Item) => x.task && x.kind === 'exam' && c.today < x.d && !isDone(c, x.id);

/* ---------- "what do I already know?" groups ---------- */
export type PreGroupId = 'ch8' | 'bi5' | 'ch' | 'bi' | 'ap';
const FIRSTS = LESSONS.filter(x => FIRST_OF[x.b + ':' + x.k] === x.id);
export const PRE_GROUPS: { id: PreGroupId; he: string; en: string; items: Lesson[] }[] = [
  { id: 'ch8', he: 'כימיה · פרק 8 (למבחן ב-13.12)', en: 'Chemistry · chapter 8 (for the 13.12 exam)', items: FIRSTS.filter(x => x.b === 'ch' && x.k.startsWith('8.')) },
  { id: 'bi5', he: 'ביולוגיה · פרק 5 גנטיקה (למבחן ב-13.12)', en: 'Biology · chapter 5 Genetics (for the 13.12 exam)', items: FIRSTS.filter(x => x.b === 'bi' && x.k.startsWith('5.')) },
  { id: 'ch', he: 'שאר הכימיה', en: 'Rest of chemistry', items: FIRSTS.filter(x => x.b === 'ch' && !x.k.startsWith('8.')) },
  { id: 'bi', he: 'שאר הביולוגיה', en: 'Rest of biology', items: FIRSTS.filter(x => x.b === 'bi' && !x.k.startsWith('5.')) },
  { id: 'ap', he: 'אנטומיה ופיזיולוגיה', en: 'Anatomy & Physiology', items: FIRSTS.filter(x => x.b === 'ap') },
];

/* ---------- mutations (applied to a draft of the plan state, same shape as before) ---------- */
/** check / uncheck an item. Returns false when nothing changed (a locked exam). */
export function applyToggle(draft: PlanState, id: string, t: string, now = Date.now()): boolean {
  const x = ITEM_BY_ID.get(id);
  if (!x) return false;
  const c: Ctx = { p: draft, best: {}, today: t };
  if (isLocked(c, x)) return false;
  if (isDone(c, id)) {
    delete draft.done[id];
    if (PRE_KEY_OF[id]) delete draft.pre[PRE_KEY_OF[id]];
  } else {
    draft.done[id] = now;
    draft.act[t] = (draft.act[t] || 0) + 1;
  }
  return true;
}
export function applyPre(draft: PlanState, key: string, now = Date.now()) {
  if (!FIRST_OF[key]) return;
  if (draft.pre[key]) delete draft.pre[key];
  else draft.pre[key] = now;
}
export function applyPreAll(draft: PlanState, group: PreGroupId, on: boolean, now = Date.now()) {
  (PRE_GROUPS.find(g => g.id === group)?.items || []).forEach(x => {
    const key = x.b + ':' + x.k;
    if (on) draft.pre[key] = draft.pre[key] || now;
    else delete draft.pre[key];
  });
}
export function applyWear(draft: PlanState, dog: DogName, id: string, earnedSet: Set<string>, lvl: number) {
  const it = WARDROBE.find(x => x.id === id);
  if (!it || !fits(it, dog) || !itemOpen(it, earnedSet, lvl)) return;
  if (!draft.wear || typeof draft.wear !== 'object') draft.wear = {};
  const w = draft.wear[dog] && typeof draft.wear[dog] === 'object' ? draft.wear[dog] : (draft.wear[dog] = {});
  if (w[it.slot] === id) delete w[it.slot];
  else w[it.slot] = id;
}
export function applyRedeem(draft: PlanState, id: string, t: string) {
  if (draft.red[id]) return;
  draft.red[id] = t;
}
