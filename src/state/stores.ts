import { create } from 'zustand';
import { persisted } from '../lib/persisted';
import { isObj, KEYS, readRaw, writeRaw } from '../lib/storage';
import journeyConfig from '../content/journey/config.json';

/* Every store keeps the exact saved shape of the old app. Unknown fields are kept as they are. */

const obj = (v: unknown) => (isObj(v) ? v : {});
const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : 0);

/* ---------- main progress: 'hila-premed-v1' ---------- */
export interface MainProgress {
  cards: Record<string, number[]>; // topicId -> indexes of cards marked "I knew it"
  best: Record<string, number>; //    topicId -> best % in the full topic practice
  wrong: Record<string, 1>; //        questionId -> 1 while the mistake is open
  answered: number;
  correct: number;
  [k: string]: unknown;
}
export const progress = persisted<MainProgress>('main', raw => {
  const o = obj(raw);
  return { ...o, cards: obj(o.cards), best: obj(o.best), wrong: obj(o.wrong), answered: num(o.answered), correct: num(o.correct) } as MainProgress;
});

/* ---------- home/ui state: 'hila-premed-v1-ui' ---------- */
export interface UiState {
  closed: Record<string, boolean>;
  last?: { id: string; tab: string };
  hsub?: string;
  htab?: 'study' | 'tools'; // home tab (old app v31)
  bk?: number;
  [k: string]: unknown;
}
export const ui = persisted<UiState>('ui', raw => {
  const o = obj(raw);
  return { ...o, closed: obj(o.closed) } as UiState;
});

/* ---------- spaced review: 'hila-premed-v1-srs' ---------- */
export type SrsState = Record<string, { s: number; d: number }>;
export const srs = persisted<SrsState>('srs', raw => obj(raw) as SrsState);

/* ---------- timed mock exams: 'hila-premed-v1-mock' ---------- */
export interface MockHistory {
  h: { d: number; p: number; n: number; s: string; t: number }[];
  [k: string]: unknown;
}
export const mockHistory = persisted<MockHistory>('mock', raw => {
  const o = obj(raw);
  return { ...o, h: Array.isArray(o.h) ? o.h : [] } as MockHistory;
});

/* ---------- practice exam setup: 'hila-premed-v1-mix' ---------- */
export interface MixState {
  mode: 'sub' | 'pick';
  sub: string; // 'all' | 'bio' | 'chem' | 'g:<group>'
  n: number;
  free: boolean;
  topics: string[];
  only: 'all' | 'wrong';
  [k: string]: unknown;
}
export const mix = persisted<MixState>('mix', raw => {
  const o = obj(raw);
  return {
    mode: 'sub', sub: 'all', n: 20, free: false, only: 'all', ...o,
    topics: Array.isArray(o.topics) ? o.topics.filter((x: unknown) => typeof x === 'string') : [],
  } as MixState;
});

/* ---------- games best scores: 'hila-premed-v1-games' ---------- */
export interface GamesState {
  best: Record<string, number>;
  [k: string]: unknown;
}
export const games = persisted<GamesState>('games', raw => {
  const o = obj(raw);
  return { ...o, best: obj(o.best) } as GamesState;
});

/* ---------- Buddy the dog: 'hila-premed-v1-dog' ---------- */
export interface DogState {
  mode?: 'on' | 'off';
  snooze?: number;
  fx?: number;
  fy?: number;
  [k: string]: unknown;
}
export const dog = persisted<DogState>('dog', raw => obj(raw) as DogState);

/* ---------- entrance exams: 'hila-premed-v1-exams' ---------- */
export interface ExamQ { id: string; perm: number[]; ans: number | null; flag: boolean }
export interface ExamRun { exam: string; started: number; part: number; i: number; parts: { qs: ExamQ[]; left: number }[] }
export interface ExamsState {
  history: { exam: string; date: number; pct: number; pass: boolean; correct: number; total: number }[];
  cur: ExamRun | null;
  [k: string]: unknown;
}
export const exams = persisted<ExamsState>('exams', raw => {
  const o = obj(raw);
  return { ...o, history: Array.isArray(o.history) ? o.history : [], cur: isObj(o.cur) ? (o.cur as ExamRun) : null } as ExamsState;
});

/* ---------- my journey: 'hila-premed-v1-plan' ---------- */
export interface PlanState {
  done: Record<string, number>; // item id -> time it was checked
  act: Record<string, number>; //  'YYYY-MM-DD' -> number of check-ins that day (streak)
  red: Record<string, string>; //  voucher id -> day it was redeemed
  pre: Record<string, number>; //  'ch:8.1' -> lessons she already knew
  seen: { b: string[]; lvl: number; g?: number };
  wear: Record<string, Record<string, string>>;
  v: number;
  [k: string]: unknown;
}
export const plan = persisted<PlanState>('plan', raw => {
  const o = obj(raw);
  const seen = obj(o.seen);
  return {
    ...o,
    done: obj(o.done), act: obj(o.act), red: obj(o.red), pre: obj(o.pre),
    seen: { ...seen, b: Array.isArray(seen.b) ? seen.b : [], lvl: typeof seen.lvl === 'number' ? seen.lvl : 0 },
    wear: isObj(o.wear) ? o.wear : structuredClone(journeyConfig.startWear),
    v: 1,
  } as PlanState;
});

/* ---------- language and theme (plain strings, this device only) ---------- */
export type Lang = 'he' | 'en';
export type Theme = 'light' | 'dark' | null;

interface Prefs {
  lang: Lang;
  theme: Theme;
  setLang: (l: Lang) => void;
  setTheme: (t: Exclude<Theme, null>) => void;
}
const applyLang = (l: Lang) => {
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';
};
export const usePrefs = create<Prefs>(set => ({
  lang: readRaw(KEYS.lang) === 'en' ? 'en' : 'he',
  theme: (() => {
    const t = readRaw(KEYS.theme);
    return t === 'dark' || t === 'light' ? t : null;
  })(),
  setLang: lang => {
    writeRaw(KEYS.lang, lang);
    applyLang(lang);
    set({ lang });
  },
  setTheme: theme => {
    writeRaw(KEYS.theme, theme);
    document.documentElement.setAttribute('data-theme', theme);
    set({ theme });
  },
}));
applyLang(usePrefs.getState().lang);

/** the theme in effect (follows the system until she picks one) */
export const effectiveTheme = (t: Theme): 'light' | 'dark' =>
  t ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
