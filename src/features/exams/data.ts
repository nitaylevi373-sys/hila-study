/* Entrance exams (Kaunas LSMU, Semmelweis, general European level).
   Same rules as the old app (v6–v30): question picking, answer order, timing and scoring.
   Saved under 'hila-premed-v1-exams' as {history, cur}; the saved shape must never change. */
import bankJson from '../../content/entrance/bank.json';
import topicsJson from '../../content/entrance/topics.json';
import examsJson from '../../content/entrance/exams.json';
import imagesJson from '../../content/entrance/images.json';
import { shuffle } from '../../lib/learning';
import { exams, type ExamQ, type ExamRun, type ExamsState } from '../../state/stores';
import type { Lang } from '../../state/stores';

export type Subj = 'bio' | 'chem';
export interface BankQ {
  id: string;
  code: string;
  s: Subj;
  q: string;
  o: string[];
  a: number;
  e: string; // Hebrew explanation
  fix?: number; // keep the original option order
  img?: string;
}
export interface XTopic {
  s: Subj;
  h: string;
  e: string;
}
/** [subject, number of questions, fixed quotas [[code, k]]] */
export type PartSubj = [Subj, number, [string, number][]?];
export interface ExamDef {
  id: string;
  badge: string;
  color: string;
  name: string | { he: string; en: string };
  place: { he: string; en: string };
  parts: { min: number; subj: PartSubj[] }[];
  back: boolean;
  neg: number;
  target: number;
  rules: { he: string[]; en: string[] };
}

export const BANK = bankJson as unknown as BankQ[];
export const XTOP = topicsJson as unknown as Record<string, XTopic>;
export const XEX = examsJson as unknown as ExamDef[];
export const XIMG = imagesJson as unknown as Record<string, string>;
export const BYID: Record<string, BankQ> = Object.fromEntries(BANK.map(q => [q.id, q]));

/* the extracted content keeps only one language for a few names */
const NAME_EN: Record<string, string> = { europe: 'General exam – European level' };

export const xEx = (id: string) => XEX.find(e => e.id === id);
export const exName = (ex: ExamDef | undefined, id: string, lang: Lang) => {
  if (!ex) return id;
  if (typeof ex.name !== 'string') return ex.name[lang] || ex.name.he;
  return lang === 'en' ? NAME_EN[ex.id] ?? ex.name : ex.name;
};
export const subjName = (s: string, lang: Lang) => (s === 'bio' ? (lang === 'en' ? 'Biology' : 'ביולוגיה') : lang === 'en' ? 'Chemistry' : 'כימיה');
export const topName = (code: string, lang: Lang) => {
  const t = XTOP[code];
  return t ? (lang === 'en' ? t.e : t.h) : code;
};
export const totQ = (ex: ExamDef) => ex.parts.reduce((t, p) => t + p.subj.reduce((u, s) => u + s[1], 0), 0);
export const totMin = (ex: ExamDef) => ex.parts.reduce((t, p) => t + p.min, 0);
export const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
export const countQ = (st: ExamRun) => st.parts.reduce((t, p) => t + p.qs.length, 0);
export const countAnswered = (st: ExamRun) => st.parts.reduce((t, p) => t + p.qs.filter(q => q.ans !== null).length, 0);

/* ---------- the exam in progress ---------- */
/** the old load-time check: drop the exam in progress if its exam or any of its questions is unknown */
export function validCur(cur: ExamsState['cur']): ExamRun | null {
  try {
    if (!cur || typeof cur !== 'object' || !xEx(cur.exam) || !Array.isArray(cur.parts) || !cur.parts.length) return null;
    const ok = cur.parts.every(p => p && Array.isArray(p.qs) && p.qs.length > 0 && p.qs.every(x => x && BYID[x.id] && Array.isArray(x.perm)));
    return ok ? cur : null;
  } catch {
    return null;
  }
}
export const useCur = () => validCur(exams.use(s => s.cur));

/* ---------- picking questions ---------- */
/* fixed: [[code, n]] taken first from those codes; the rest comes from the subject's other questions, one of every topic first,
   then at random (so bigger topics get more). Codes starting with 'L-' (the real LSMU test) only come through fixed quotas. */
export function xPick(subject: Subj, n: number, fixed: [string, number][] | undefined, used: Set<string>): BankQ[] {
  const out: BankQ[] = [];
  (fixed || []).forEach(([code, k]) =>
    shuffle(BANK.filter(q => q.code === code && !used.has(q.id)))
      .slice(0, k)
      .forEach(q => {
        out.push(q);
        used.add(q.id);
      }),
  );
  const fixedCodes = (fixed || []).map(f => f[0]);
  const pool = shuffle(BANK.filter(q => q.s === subject && !used.has(q.id) && !fixedCodes.includes(q.code) && !q.code.startsWith('L-')));
  const codes = [...new Set(pool.map(q => q.code))];
  const rest = n - out.length;
  if (rest >= codes.length)
    codes.forEach(c => {
      const q = pool.find(x => x.code === c && !used.has(x.id));
      if (q) {
        out.push(q);
        used.add(q.id);
      }
    });
  for (const q of pool) {
    if (out.length >= n) break;
    if (!used.has(q.id)) {
      out.push(q);
      used.add(q.id);
    }
  }
  return fixed ? shuffle(out) : out.sort((a, b) => a.code.localeCompare(b.code));
}

export function newRun(id: string): ExamRun | null {
  const ex = xEx(id);
  if (!ex) return null;
  const used = new Set<string>();
  return {
    exam: id,
    started: Date.now(),
    part: 0,
    i: 0,
    parts: ex.parts.map(p => {
      const qs: ExamQ[] = [];
      p.subj.forEach(([s, n, fixed]) =>
        xPick(s, n, fixed, used).forEach(q => {
          const idx = q.o.map((_, k) => k);
          qs.push({ id: q.id, perm: q.fix ? idx : shuffle(idx), ans: null, flag: false });
        }),
      );
      return { qs, left: p.min * 60 };
    }),
  };
}

/** a new exam replaces the one in progress */
export function startExam(id: string) {
  const run = newRun(id);
  if (!run) return false;
  exams.update(d => {
    d.cur = run;
  });
  return true;
}

/* ---------- scoring ---------- */
export interface Item {
  i: number;
  qi: ExamQ;
  q: BankQ;
  chosen: number | null;
  ok: boolean;
  blank: boolean;
}
export interface Tally {
  c: number;
  n: number;
}
export interface Score {
  ex: ExamDef;
  items: Item[];
  correct: number;
  blank: number;
  wrong: number;
  pts: number;
  pct: number;
  pass: boolean;
  bySubj: Record<string, Tally>;
  byTopic: Record<string, Tally>;
}
export function xScore(st: ExamRun): Score {
  const ex = xEx(st.exam)!;
  const items: Item[] = [];
  st.parts.forEach(p =>
    p.qs.forEach(qi => {
      const q = BYID[qi.id];
      const chosen = qi.ans === null ? null : qi.perm[qi.ans] ?? null;
      items.push({ i: items.length, qi, q, chosen, ok: chosen === q.a, blank: chosen === null });
    }),
  );
  const correct = items.filter(i => i.ok).length,
    blank = items.filter(i => i.blank).length,
    wrong = items.length - correct - blank;
  const pts = Math.max(0, correct - ex.neg * wrong),
    pct = Math.round((pts / items.length) * 1000) / 10;
  const bySubj: Record<string, Tally> = {},
    byTopic: Record<string, Tally> = {};
  items.forEach(it => {
    for (const [o, k] of [
      [bySubj, it.q.s],
      [byTopic, it.q.code],
    ] as const) {
      o[k] = o[k] || { c: 0, n: 0 };
      o[k].n++;
      if (it.ok) o[k].c++;
    }
  });
  return { ex, items, correct, blank, wrong, pts, pct, pass: pct >= ex.target, bySubj, byTopic };
}

/* the last scored exam (shown on /exams/result until the page is reloaded) */
let last: Score | null = null;
export const lastResult = () => last;

/** scores the exam, adds it to the history (max 200) and clears the exam in progress */
export function finishExam(st: ExamRun): Score {
  const R = xScore(st);
  last = R;
  exams.update(d => {
    d.history.push({ exam: st.exam, date: Date.now(), pct: R.pct, pass: R.pass, correct: R.correct, total: R.items.length });
    if (d.history.length > 200) d.history = d.history.slice(-200);
    d.cur = null;
  });
  return R;
}
