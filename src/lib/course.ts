/* The course map (old COURSE29): chemistry / general biology / anatomy & physiology -> chapters in lesson order.
   Lessons come from course.json (`names` = lesson numbers in course order, `lessons` = lesson -> topic id).
   A topic that is not a numbered lesson goes to "more topics" of its subject (`extra`, default biology). */
import type { Content, Topic } from '../content';

export type CourseKey = 'ch' | 'bi' | 'ap';
export const COURSE_KEYS: CourseKey[] = ['ch', 'bi', 'ap'];

export interface Chapter {
  n: string;
  items: { num: string; t: Topic }[];
}
export interface CourseSubject {
  chapters: Chapter[];
  extra: Topic[];
}

const cache = new WeakMap<Content, Record<CourseKey, CourseSubject>>();

export function courseOf(c: Content): Record<CourseKey, CourseSubject> {
  const hit = cache.get(c);
  if (hit) return hit;
  const out = {} as Record<CourseKey, CourseSubject>;
  const used = new Set<string>();
  COURSE_KEYS.forEach(k => {
    const jt: Record<string, string> = { ...c.course.lessons[k] };
    if (k === 'ch') {
      if (!jt.R) jt.R = 'gen_radio';
      if (!jt.C) jt.C = 'gen_colligative';
    }
    const chapters: Chapter[] = [];
    let cur: Chapter | null = null;
    let major: string | null = null;
    Object.keys(c.course.names[k]).forEach(n => {
      const m = /^(\d+)\./.exec(n);
      if (m) major = m[1];
      const t = c.byId.get(jt[n]);
      if (!t || used.has(t.id) || major == null) return;
      if (!cur || cur.n !== major) {
        cur = { n: major, items: [] };
        chapters.push(cur);
      }
      cur.items.push({ num: n, t });
      used.add(t.id);
    });
    out[k] = { chapters, extra: [] };
  });
  c.topics.forEach(t => {
    if (!used.has(t.id)) out[(c.course.extra[t.id] as CourseKey) || 'bi'].extra.push(t);
  });
  cache.set(c, out);
  return out;
}

export const courseTopics = (s: CourseSubject) => [...s.chapters.flatMap(ch => ch.items.map(x => x.t)), ...s.extra];

export function subjectOfTopic(c: Content, id: string): CourseKey | undefined {
  const C = courseOf(c);
  return COURSE_KEYS.find(k => courseTopics(C[k]).some(t => t.id === id));
}

/** the lesson number shown for a topic ("8.5", "★" for the optional ones, "+" for extra topics) */
export function lessonLabel(c: Content, id: string) {
  const C = courseOf(c);
  for (const k of COURSE_KEYS) {
    for (const ch of C[k].chapters) {
      const it = ch.items.find(x => x.t.id === id);
      if (it) return /^\d/.test(it.num) ? it.num : '★';
    }
  }
  return '+';
}

/** previous / next topic in course order */
export function neighbours(c: Content, id: string) {
  const k = subjectOfTopic(c, id);
  if (!k) return { prev: null, next: null };
  const list = courseTopics(courseOf(c)[k]);
  const i = list.findIndex(t => t.id === id);
  return { prev: list[i - 1] || null, next: list[i + 1] || null };
}
