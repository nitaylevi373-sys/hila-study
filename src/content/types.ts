/* Shapes of the content files in src/content. See CONTENT.md for how to add a topic. */

export interface RawQuestion {
  q: string; //   question (usually English, like the course exams)
  o: string[]; // 3–5 options
  a: number; //   index of the right option
  e: string; //   explanation (Hebrew)
  eEn: string; // explanation (English)
}

export interface SortGame { t: string; bins: Record<string, string>; items: [string, string, string?][]; why?: Record<string, string> }
export interface OrderGame { t: string; steps: string[]; note?: string }
export interface AtlasGame { svg: string; t: string; ask?: string[]; h?: Record<string, string> }
export interface Lab { sort?: SortGame[]; order?: OrderGame[]; atlas?: AtlasGame[] }

export interface TopicFile {
  id: string; //       never change: progress is saved by this id
  subject: 'bio' | 'chem';
  group: string; //    one of subjects.json
  title: string; //    Hebrew title
  en: string; //       English title with the course number, e.g. "C1.1 The Atom"
  summary: string; //  HTML (h3, ul, table.t inside div.tw, div.tip, div.formula, div.trap)
  summaryEn: string;
  cards: [string, string][]; // never reorder: progress is saved by card index
  quiz: RawQuestion[]; //       never reorder: progress is saved by `${id}-${index}`
  exam?: RawQuestion[]; //      exam-only questions, saved as `x:${id}-${index}`
  lab?: Lab;
}

export interface Question extends RawQuestion {
  id: string;
  topicId: string;
  exam?: boolean;
}

export interface Topic extends Omit<TopicFile, 'quiz' | 'exam'> {
  quiz: Question[];
  exam: Question[];
}

export interface Subject { id: string; he: string; en: string }

export interface Diagram {
  vb: string;
  body: string;
  parts: Record<string, { n: string; h: string; l?: (number | string)[] }>;
}
