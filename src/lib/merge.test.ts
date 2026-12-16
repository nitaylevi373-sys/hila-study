import { describe, expect, it } from 'vitest';
import { merge3, mergeSnapshots } from './merge';

describe('merge3', () => {
  it('takes the side that changed', () => {
    expect(merge3({ a: 1 }, { a: 1 }, { a: 2 })).toEqual({ a: 2 });
    expect(merge3({ a: 1 }, { a: 3 }, { a: 1 })).toEqual({ a: 3 });
  });

  it('adds up counters from both devices', () => {
    const base = { answered: 10, correct: 8, best: {}, cards: {}, wrong: {} };
    const phone = { ...base, answered: 15, correct: 12 };
    const laptop = { ...base, answered: 13, correct: 9 };
    const m = merge3(base, phone, laptop) as typeof base;
    expect(m.answered).toBe(18);
    expect(m.correct).toBe(13);
  });

  it('keeps the best score and merges known cards', () => {
    const base = { best: { a: 50 }, cards: { a: [0, 1] } };
    const l = { best: { a: 70 }, cards: { a: [0, 1, 2] } };
    const r = { best: { a: 60, b: 40 }, cards: { a: [1, 5] } };
    expect(merge3(base, l, r)).toEqual({ best: { a: 70, b: 40 }, cards: { a: [1, 2, 5] } });
  });

  it('respects a deletion made on one side only', () => {
    const base = { wrong: { q1: 1, q2: 1 } };
    const l = { wrong: { q2: 1 } }; //            fixed q1 on this device
    const r = { wrong: { q1: 1, q2: 1, q3: 1 } }; // new mistake on the other
    expect(merge3(base, l, r)).toEqual({ wrong: { q2: 1, q3: 1 } });
  });

  it('merges history lists without duplicates', () => {
    const h1 = { d: 1, p: 50 }, h2 = { d: 2, p: 60 }, h3 = { d: 3, p: 70 };
    expect(merge3({ h: [h1] }, { h: [h1, h2] }, { h: [h1, h3] })).toEqual({ h: [h1, h2, h3] });
  });

  it('adds up the journey check-ins of a day', () => {
    expect(merge3({ act: { '2026-12-16': 1 } }, { act: { '2026-12-16': 2 } }, { act: { '2026-12-16': 3 } })).toEqual({ act: { '2026-12-16': 4 } });
  });
});

describe('mergeSnapshots', () => {
  it('merges per storage key', () => {
    const base = { k1: JSON.stringify({ answered: 1 }), k2: '"x"' };
    const local = { k1: JSON.stringify({ answered: 2 }), k2: '"x"' };
    const remote = { k1: JSON.stringify({ answered: 3 }), k2: '"y"', k3: '{}' };
    const m = mergeSnapshots(base, local, remote);
    expect(JSON.parse(m.k1).answered).toBe(4);
    expect(m.k2).toBe('"y"');
    expect(m.k3).toBe('{}');
  });
});
