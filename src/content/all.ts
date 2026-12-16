/* Loads every content file. This module is imported lazily (it is the big chunk),
   so the app shell paints first. */
import type { Diagram, Question, Subject, Topic, TopicFile } from './types';
import order from './topic-order.json';
import subjects from './subjects.json';
import course from './course.json';
import formulas from './formulas.json';
import cheatSheet from './cheat-sheet.json';
import lines from './lines.json';
import labEn from './lab-en.json';
import diagrams from './diagrams.json';

const files = import.meta.glob<TopicFile>('./topics/*.json', { eager: true, import: 'default' });

const byFile = new Map<string, TopicFile>();
Object.values(files).forEach(f => byFile.set(f.id, f));

/* topic-order.json keeps the order of the old app; a new topic file that is not listed yet goes at the end */
const ids = [...order, ...[...byFile.keys()].filter(id => !order.includes(id)).sort()];

const topics: Topic[] = ids.map(id => {
  const f = byFile.get(id);
  if (!f) throw new Error('missing topic file: ' + id);
  const quiz: Question[] = f.quiz.map((q, i) => ({ ...q, id: `${id}-${i}`, topicId: id }));
  const exam: Question[] = (f.exam || []).map((q, i) => ({ ...q, id: `x:${id}-${i}`, topicId: id, exam: true }));
  return { ...f, quiz, exam };
});

const byId = new Map(topics.map(t => [t.id, t]));
const practiceQ = topics.flatMap(t => t.quiz); //                     ALLQ in the old app
const examOnlyQ = topics.flatMap(t => t.exam); //                     EXALL
const examQ = topics.flatMap(t => (t.exam.length ? t.exam : t.quiz)); // EXQ: exams prefer the exam-only bank
const allQ = [...practiceQ, ...examOnlyQ]; //                         ALLQX
const qById = new Map(allQ.map(q => [q.id, q]));

export const content = {
  topics,
  byId,
  subjects: subjects as Subject[],
  practiceQ,
  examQ,
  allQ,
  qById,
  course: course as unknown as {
    chapters: Record<string, Record<string, [string, string]>>;
    extra: Record<string, string>;
    lessons: Record<string, Record<string, string>>;
    names: Record<string, Record<string, string>>;
    subjects: Record<string, { h: string; e: string; i: string }>;
  },
  formulas: formulas as unknown as Record<string, [string, string, string][]>,
  cheatSheet,
  lines,
  labEn: labEn as Record<string, string>,
  diagrams: diagrams as unknown as Record<string, Diagram>,
};

export type Content = typeof content;
