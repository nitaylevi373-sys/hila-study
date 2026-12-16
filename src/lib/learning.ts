/* Learning rules, the same as in the old app: what counts as known, mastery, mistakes, spaced review. */
import type { Content, Question, Topic } from '../content';
import { progress, srs, type MainProgress, type SrsState } from '../state/stores';

export const PASS = 70; // pass mark for every exam and quiz
export const DAY = 864e5;
const STEPS = [1, 3, 7, 14]; // spaced review: days until the next review

export const shuffle = <T,>(a: readonly T[]): T[] => {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};

/** in an exam the answer order is mixed every time, so the letter of the right answer cannot be memorised.
    Questions with "both / all of / A and B" options keep their order. */
export function freshOrder(q: Question): Question {
  if (q.o.some(o => /\b(both|all of|none of|neither|all the|any of)\b/i.test(o) || /\b[A-E]\s*(and|&|,)\s*[A-E]\b/.test(o))) return q;
  const ord = shuffle(q.o.map((_, i) => i));
  return { ...q, o: ord.map(i => q.o[i]), a: ord.indexOf(q.a) };
}

export const knownCount = (P: MainProgress, t: Topic) => (P.cards[t.id] || []).length;
export const started = (P: MainProgress, t: Topic) => knownCount(P, t) > 0 || P.best[t.id] != null;
/** cards known (%) and best practice score, averaged; before any practice the cards count half */
export function mastery(P: MainProgress, t: Topic) {
  const k = t.cards.length ? (100 * knownCount(P, t)) / t.cards.length : 0;
  const b = P.best[t.id];
  return Math.round(b == null ? k * 0.5 : (k + b) / 2);
}
export const masteryTone = (m: number) => (m >= 70 ? 'good' : m >= 40 ? 'mid' : 'low');
export const weakTopics = (c: Content, P: MainProgress, n = 6) =>
  c.topics.filter(t => started(P, t) && mastery(P, t) < 70).sort((a, b) => mastery(P, a) - mastery(P, b)).slice(0, n);

export const wrongIds = (c: Content, P: MainProgress) => Object.keys(P.wrong).filter(id => c.qById.has(id));

/* ---------- spaced review ---------- */
function srsBad(d: SrsState, id: string) {
  d[id] = { s: 0, d: Date.now() + STEPS[0] * DAY };
}
function srsGood(d: SrsState, id: string) {
  const r = d[id];
  if (!r || r.d > Date.now()) return;
  if (r.s + 1 >= STEPS.length) delete d[id];
  else {
    r.s++;
    r.d = Date.now() + STEPS[r.s] * DAY;
  }
}
export function srsDue(c: Content, S: SrsState) {
  const now = Date.now();
  const cards: { t: Topic; i: number }[] = [];
  const qs: Question[] = [];
  Object.keys(S).forEach(id => {
    if (!S[id] || S[id].d > now) return;
    if (id.startsWith('c:')) {
      const [, tid, i] = id.split(':');
      const t = c.byId.get(tid);
      if (t && t.cards[+i]) cards.push({ t, i: +i });
    } else if (id.startsWith('q:')) {
      const q = c.qById.get(id.slice(2));
      if (q) qs.push(q);
    }
  });
  return { cards, qs };
}
export const srsSoon = (S: SrsState) => Object.values(S).filter(r => r && r.d > Date.now() && r.d - Date.now() <= 7 * DAY).length;

/* ---------- recording answers ---------- */
/** a practice/exam question was answered (counts, open mistakes, spaced review) */
export function recordAnswer(q: Question, ok: boolean) {
  progress.update(S => {
    S.answered++;
    if (ok) {
      S.correct++;
      delete S.wrong[q.id];
    } else S.wrong[q.id] = 1;
  });
  srs.update(d => (ok ? srsGood(d, 'q:' + q.id) : srsBad(d, 'q:' + q.id)));
}

/** a flashcard was marked "I knew it" / "not yet" */
export function recordCard(topicId: string, i: number, ok: boolean) {
  progress.update(S => {
    const arr = S.cards[topicId] || (S.cards[topicId] = []);
    if (ok) {
      if (!arr.includes(i)) arr.push(i);
    } else {
      const p = arr.indexOf(i);
      if (p > -1) arr.splice(p, 1);
    }
  });
  srs.update(d => (ok ? srsGood(d, `c:${topicId}:${i}`) : srsBad(d, `c:${topicId}:${i}`)));
}

/** best score is kept only for a full run of the topic's practice questions */
export function recordBest(topicId: string, pct: number) {
  progress.update(S => {
    S.best[topicId] = Math.max(S.best[topicId] || 0, pct);
  });
}

export function resetCards(topicId: string) {
  progress.update(S => {
    S.cards[topicId] = [];
  });
}

export const verdict = (pct: number, t: (he: string, en: string) => string) =>
  pct >= 90 ? t('מצוין!', 'Excellent!') : pct >= 70 ? t('טוב מאוד', 'Very good') : pct >= 55 ? t('כיוון טוב. כדאי לעבור על הטעויות', 'Good direction. Worth reviewing the mistakes') : t('כדאי לעבור על הטעויות ולנסות שוב', 'Review the mistakes and try again');
