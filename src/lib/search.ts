/* Search across topics, flashcards, questions and summaries (ported from the old app). */
import type { Content, Question, Topic } from '../content';
import { subjectName, topicSummary, topicTitle } from '../content';
import type { Lang } from '../state/stores';
import { escapeHtml } from './bidi';

const SUBMAP: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '−': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"',
};
/* same length as the input, so match positions line up with the original text */
export const snorm = (s: string) => Array.from(String(s), ch => SUBMAP[ch] || ch.toLowerCase()).join('');
const qnorm = (s: string) => snorm(String(s).replace(/[֑-ׇ]/g, '')).trim();

export type Entry =
  | { k: 'topic'; t: Topic; a: string; b: string; n: string }
  | { k: 'card'; t: Topic; i: number; a: string; b: string; n: string; na: string }
  | { k: 'q'; t: Topic; q: Question; a: string; b: string; n: string }
  | { k: 'sum'; t: Topic; a: string; n: string };

const strip = (h: string) => {
  const d = document.createElement('div');
  d.innerHTML = h.replace(/<(br|\/p|\/li|\/h3|\/tr|\/div)>/gi, ' · ');
  return (d.textContent || '').replace(/\s+/g, ' ').replace(/( · )+/g, ' · ').trim();
};

const cache = new Map<string, Entry[]>();
function index(c: Content, lang: Lang): Entry[] {
  const hit = cache.get(lang);
  if (hit) return hit;
  const out: Entry[] = [];
  c.topics.forEach(t => {
    const title = topicTitle(t, lang);
    out.push({ k: 'topic', t, a: title, b: t.en, n: snorm(title + ' ' + t.title + ' ' + t.en + ' ' + subjectName(c, t.group, lang)) });
    t.cards.forEach((cd, i) => out.push({ k: 'card', t, i, a: cd[0], b: cd[1], n: snorm(cd[0] + ' ' + cd[1]), na: snorm(cd[0]) }));
    t.quiz.forEach(q => out.push({ k: 'q', t, q, a: q.q, b: q.o[q.a], n: snorm(q.q + ' ' + q.o.join(' ')) }));
    const s = strip(topicSummary(t, lang));
    out.push({ k: 'sum', t, a: s, n: snorm(s) });
  });
  cache.set(lang, out);
  return out;
}

export interface Results {
  topic: Entry[];
  card: Entry[];
  q: Entry[];
  sum: Entry[];
  terms: string[];
  total: number;
}

export function search(c: Content, lang: Lang, raw: string): Results | null {
  const terms = qnorm(raw).split(/\s+/).filter(Boolean);
  if (!terms.length || terms.join('').length < 2) return null;
  const res: Results = { topic: [], card: [], q: [], sum: [], terms, total: 0 };
  index(c, lang).forEach(e => {
    if (terms.every(w => e.n.includes(w))) res[e.k].push(e);
  });
  const starts = (e: Entry) => (snorm(e.a).startsWith(terms[0]) ? 0 : 1);
  res.topic.sort((x, y) => starts(x) - starts(y));
  const inFront = (e: Entry) => (e.k === 'card' && terms.every(w => e.na.includes(w)) ? 0 : 1);
  res.card.sort((x, y) => inFront(x) - inFront(y) || starts(x) - starts(y));
  /* topics whose title does not match but whose summary does */
  res.sum = res.sum.filter(e => !res.topic.some(x => x.t === e.t));
  res.total = res.topic.length + res.card.length + res.q.length + res.sum.length;
  return res;
}

/** escaped HTML with every match wrapped in <mark> */
export function hlite(raw: string, terms: string[]) {
  raw = String(raw);
  const n = snorm(raw);
  const on: boolean[] = new Array(raw.length).fill(false);
  terms.forEach(w => {
    let i = n.indexOf(w);
    while (i > -1) {
      for (let k = i; k < i + w.length; k++) on[k] = true;
      i = n.indexOf(w, i + 1);
    }
  });
  let h = '', cur = false, buf = '';
  for (let i = 0; i <= raw.length; i++) {
    const v: boolean = i < raw.length ? on[i] : !cur;
    if (v !== cur || i === raw.length) {
      h += cur ? `<mark>${escapeHtml(buf)}</mark>` : escapeHtml(buf);
      buf = '';
      cur = v;
    }
    if (i < raw.length) buf += raw[i];
  }
  return h;
}

export function snippet(raw: string, terms: string[], len: number) {
  const n = snorm(raw);
  let i = n.indexOf(terms[0]);
  if (i < 0) i = 0;
  const a = Math.max(0, i - (len >> 1)), b = Math.min(raw.length, a + len);
  return (a > 0 ? '…' : '') + raw.slice(a, b) + (b < raw.length ? '…' : '');
}

/** highlight matches inside a rendered summary and scroll to the first one */
export function markIn(root: HTMLElement, terms: string[]) {
  const norm = terms.map(t => qnorm(t)).filter(Boolean);
  if (!root || !norm.length) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits: [Text, number, number][] = [];
  let node: Node | null;
  while ((node = w.nextNode())) {
    const n = snorm(node.nodeValue || '');
    norm.forEach(t => {
      const i = n.indexOf(t);
      if (i > -1) hits.push([node as Text, i, t.length]);
    });
  }
  let first: HTMLElement | null = null;
  hits.forEach(([nd, i, l]) => {
    if (!nd.parentNode || i + l > (nd.nodeValue || '').length) return;
    const r = document.createRange();
    r.setStart(nd, i);
    r.setEnd(nd, i + l);
    const m = document.createElement('mark');
    m.className = 'sr-hit';
    try {
      r.surroundContents(m);
      if (!first) first = m;
    } catch {
      /* ignore */
    }
  });
  if (first) setTimeout(() => (first as HTMLElement | null)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
}
