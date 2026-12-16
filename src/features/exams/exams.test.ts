import { beforeEach, describe, expect, it, vi } from 'vitest';

/* a tiny in-memory stand-in for the saved exams store */
const mem = vi.hoisted(() => ({ v: { history: [] as unknown[], cur: null as unknown } }));
vi.mock('../../state/stores', () => ({
  exams: {
    get: () => mem.v,
    update: (fn: (d: typeof mem.v) => unknown) => {
      const d = structuredClone(mem.v);
      const r = fn(d);
      mem.v = (r === undefined ? d : r) as typeof mem.v;
    },
    use: () => {
      throw new Error('not in tests');
    },
  },
}));

import { BANK, BYID, finishExam, newRun, startExam, totQ, validCur, xEx, XEX, xPick, xScore } from './data';
import type { ExamRun } from '../../state/stores';

beforeEach(() => {
  mem.v = { history: [], cur: null };
});

describe('picking questions', () => {
  it('LSMU: 20 questions from the real test and 10 others in each subject, all different', () => {
    for (let n = 0; n < 20; n++) {
      const run = newRun('lsmu')!;
      const ids = run.parts[0].qs.map(q => q.id);
      expect(ids.length).toBe(60);
      expect(new Set(ids).size).toBe(60);
      const qs = ids.map(id => BYID[id]);
      expect(qs.filter(q => q.code === 'L-bio').length).toBe(20);
      expect(qs.filter(q => q.code === 'L-chem').length).toBe(20);
      expect(qs.filter(q => q.s === 'bio').length).toBe(30);
      expect(qs.filter(q => q.s === 'chem').length).toBe(30);
      // the biology block comes first
      expect(qs.slice(0, 30).every(q => q.s === 'bio')).toBe(true);
    }
  });

  it('general pools never use the real LSMU questions and are sorted by topic', () => {
    const used = new Set<string>();
    const out = xPick('bio', 20, undefined, used);
    expect(out.length).toBe(20);
    expect(out.some(q => q.code.startsWith('L-'))).toBe(false);
    const codes = out.map(q => q.code);
    expect([...codes].sort((a, b) => a.localeCompare(b))).toEqual(codes);
  });

  it('Semmelweis: two parts of 20 with 20 minutes each', () => {
    const run = newRun('semmel')!;
    expect(run.parts.map(p => p.qs.length)).toEqual([20, 20]);
    expect(run.parts.map(p => p.left)).toEqual([1200, 1200]);
    expect(run.parts[0].qs.every(q => BYID[q.id].s === 'bio')).toBe(true);
    expect(run.parts[1].qs.every(q => BYID[q.id].s === 'chem')).toBe(true);
  });

  it('every exam has the right number of questions; fixed questions keep their order', () => {
    for (const ex of XEX) {
      const run = newRun(ex.id)!;
      expect(run.parts.reduce((t, p) => t + p.qs.length, 0)).toBe(totQ(ex));
      for (const p of run.parts)
        for (const x of p.qs) {
          const q = BYID[x.id];
          expect([...x.perm].sort()).toEqual(q.o.map((_, k) => k));
          if (q.fix) expect(x.perm).toEqual(q.o.map((_, k) => k));
          expect(x.ans).toBe(null);
          expect(x.flag).toBe(false);
        }
    }
  });
});

describe('scoring', () => {
  const answerAll = (run: ExamRun, right: number, wrong: number) => {
    let k = 0;
    for (const p of run.parts)
      for (const x of p.qs) {
        const q = BYID[x.id];
        if (k < right) x.ans = x.perm.indexOf(q.a);
        else if (k < right + wrong) x.ans = x.perm.findIndex(oi => oi !== q.a);
        k++;
      }
  };

  it('Semmelweis takes a quarter point off for every mistake', () => {
    const run = newRun('semmel')!;
    answerAll(run, 30, 8); // 2 blank
    const R = xScore(run);
    expect([R.correct, R.wrong, R.blank]).toEqual([30, 8, 2]);
    expect(R.pts).toBe(28);
    expect(R.pct).toBe(70);
    expect(R.pass).toBe(true);
  });

  it('finishing adds to the history and clears the exam in progress', () => {
    expect(startExam('europe')).toBe(true);
    const run = validCur(mem.v.cur as ExamRun)!;
    expect(run).toBeTruthy();
    answerAll(run, 10, 5);
    const R = finishExam(run);
    expect(R.pct).toBe(25);
    expect(mem.v.cur).toBe(null);
    expect(mem.v.history).toEqual([{ exam: 'europe', date: expect.any(Number), pct: 25, pass: false, correct: 10, total: 40 }]);
  });

  it('keeps at most 200 attempts', () => {
    mem.v.history = Array.from({ length: 200 }, (_, i) => ({ exam: 'lsmu', date: i, pct: 1, pass: false, correct: 0, total: 60 }));
    finishExam(newRun('lsmu')!);
    expect(mem.v.history.length).toBe(200);
    expect((mem.v.history[0] as { date: number }).date).toBe(1);
  });
});

describe('the saved exam in progress', () => {
  it('a valid run is kept as it is', () => {
    const run = newRun('lsmu')!;
    expect(validCur(run)).toBe(run);
  });
  it('an unknown exam or a missing question drops it', () => {
    const run = newRun('lsmu')!;
    expect(validCur({ ...run, exam: 'nope' })).toBe(null);
    const bad = structuredClone(run);
    bad.parts[0].qs[3].id = 'zz-999';
    expect(validCur(bad)).toBe(null);
    expect(validCur({ exam: 'lsmu' } as unknown as ExamRun)).toBe(null);
  });
  it('the bank has unique ids and every exam id resolves', () => {
    expect(new Set(BANK.map(q => q.id)).size).toBe(BANK.length);
    expect(xEx('semmel')?.neg).toBe(0.25);
  });
});
