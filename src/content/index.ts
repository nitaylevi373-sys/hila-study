import { create } from 'zustand';
import type { Content } from './all';
import type { Question, Topic } from './types';
import type { Lang } from '../state/stores';

export type { Content } from './all';
export * from './types';

const useContentStore = create<{ c: Content | null; error: string | null }>(() => ({ c: null, error: null }));

export function loadContent() {
  import('./all')
    .then(m => useContentStore.setState({ c: m.content }))
    .catch(e => useContentStore.setState({ error: String(e) }));
}
export const useContentState = () => useContentStore(s => s);
/** the loaded content (the app only renders screens after it is loaded) */
export const useContent = () => useContentStore(s => s.c) as Content;
export const getContent = () => useContentStore.getState().c as Content;

/* ---------- language-aware accessors ---------- */
export const topicTitle = (t: Topic, lang: Lang) => (lang === 'en' ? t.en.replace(/^[0-9]+\.[0-9A-Za-z]+\s+/, '') : t.title);
export const topicSummary = (t: Topic, lang: Lang) => (lang === 'en' && t.summaryEn ? t.summaryEn : t.summary);
export const explanation = (q: Question, lang: Lang) => (lang === 'en' && q.eEn ? q.eEn : q.e);
export const labText = (c: Content, s: string, lang: Lang) => (lang === 'en' ? c.labEn[s] ?? s : s);
export const subjectName = (c: Content, id: string, lang: Lang) => {
  const s = c.subjects.find(x => x.id === id);
  return s ? (lang === 'en' ? s.en : s.he) : '';
};

/** topics of a group in display order: lesson 1.1 "The Atom" first inside the atom group */
export function groupTopics(c: Content, g: string) {
  const ts = c.topics.filter(t => t.group === g);
  const f = ts.find(t => t.id === 'gen_atom');
  return g === 'atom' && f ? [f, ...ts.filter(t => t !== f)] : ts;
}
