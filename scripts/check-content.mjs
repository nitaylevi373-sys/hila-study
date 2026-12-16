#!/usr/bin/env node
/* Content integrity check: runs before every build (npm run build) and on its own (npm run check).
   It fails (exit 1) on anything that would break the app or Hila's saved progress.
   Warnings are printed but do not stop the build. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const read = p => JSON.parse(readFileSync(join(root, p), 'utf8'));
const errors = [], warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const HEB = /[֐-׿]/;
const plain = s => String(s).replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ');

const subjects = read('subjects.json');
const groupIds = new Set(subjects.map(s => s.id));
const order = read('topic-order.json');
const files = readdirSync(join(root, 'topics')).filter(f => f.endsWith('.json'));
const labEn = read('lab-en.json');
const diagrams = read('diagrams.json');
const course = read('course.json');

const ids = new Set();
let nCards = 0, nQ = 0, nX = 0, nGames = 0;

for (const f of files) {
  let t;
  try {
    t = read(join('topics', f));
  } catch (e) {
    err(f, 'invalid JSON: ' + e.message);
    continue;
  }
  const w = t.id || f;
  if (!t.id || f !== t.id + '.json') err(f, `file name must be "<id>.json" (id is "${t.id}")`);
  if (ids.has(t.id)) err(w, 'duplicate topic id');
  ids.add(t.id);
  if (!/^[a-z][a-z0-9_]*$/.test(t.id || '')) err(w, 'id must be lowercase letters, digits or _');
  if (!['bio', 'chem'].includes(t.subject)) err(w, `subject must be "bio" or "chem", got "${t.subject}"`);
  if (!groupIds.has(t.group)) err(w, `group "${t.group}" is not in subjects.json`);
  for (const k of ['title', 'en', 'summary', 'summaryEn']) if (typeof t[k] !== 'string' || !t[k].trim()) err(w, `missing ${k}`);
  if (t.en && HEB.test(t.en)) err(w, 'English title contains Hebrew');
  if (t.summaryEn && HEB.test(plain(t.summaryEn))) warn(w, 'English summary contains Hebrew letters');

  // cards
  if (!Array.isArray(t.cards)) err(w, 'cards must be a list');
  else {
    const fronts = new Set();
    t.cards.forEach((c, i) => {
      if (!Array.isArray(c) || c.length < 2 || !String(c[0]).trim() || !String(c[1]).trim()) err(w, `card ${i} must be [front, back]`);
      else {
        const k = String(c[0]).trim();
        if (fronts.has(k)) warn(w, `card ${i} repeats the front "${k.slice(0, 40)}"`);
        fronts.add(k);
      }
    });
    nCards += t.cards.length;
  }

  // questions
  const checkQ = (list, kind) => {
    if (list === undefined && kind === 'exam') return;
    if (!Array.isArray(list)) return err(w, `${kind} must be a list`);
    const seen = new Set();
    list.forEach((q, i) => {
      const at = `${w} ${kind}[${i}]`;
      if (!q || typeof q.q !== 'string' || !q.q.trim()) return err(at, 'missing question text');
      if (!Array.isArray(q.o) || q.o.length < 2 || q.o.length > 6) err(at, `needs 2–6 options, has ${q.o?.length}`);
      else {
        if (q.o.length < 3 || q.o.length > 5) warn(at, `${q.o.length} options (usually 3–5)`);
        if (new Set(q.o.map(o => String(o).trim())).size !== q.o.length) err(at, 'two options are the same');
        if (!Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length) err(at, `answer index ${q.a} is out of range`);
      }
      if (typeof q.e !== 'string' || !q.e.trim()) err(at, 'missing Hebrew explanation (e)');
      if (typeof q.eEn !== 'string' || !q.eEn.trim()) err(at, 'missing English explanation (eEn)');
      else if (HEB.test(plain(q.eEn))) warn(at, 'English explanation contains Hebrew letters');
      const key = q.q.trim();
      if (seen.has(key)) warn(at, 'same question text appears twice in this topic');
      seen.add(key);
    });
    return list.length;
  };
  nQ += checkQ(t.quiz, 'quiz') || 0;
  nX += checkQ(t.exam, 'exam') || 0;

  // games
  const L = t.lab || {};
  const tr = s => {
    if (HEB.test(s) && labEn[s] === undefined) warn(w, `game text has no English: "${String(s).slice(0, 40)}"`);
  };
  (L.sort || []).forEach((g, i) => {
    const at = `${w} sort[${i}]`;
    nGames++;
    tr(g.t);
    const bins = Object.keys(g.bins || {});
    if (bins.length < 2) err(at, 'needs at least 2 bins');
    Object.values(g.bins || {}).forEach(tr);
    (g.items || []).forEach((it, j) => {
      if (!bins.includes(it[1])) err(at, `item ${j} points to unknown bin "${it[1]}"`);
      tr(it[0]);
    });
    if (!(g.items || []).length) err(at, 'no items');
  });
  (L.order || []).forEach((g, i) => {
    const at = `${w} order[${i}]`;
    nGames++;
    tr(g.t);
    if (!Array.isArray(g.steps) || g.steps.length < 3) err(at, 'needs at least 3 steps');
    else if (new Set(g.steps).size !== g.steps.length) err(at, 'two steps are the same');
    (g.steps || []).forEach(tr);
    if (g.note) tr(g.note);
  });
  (L.atlas || []).forEach((g, i) => {
    const at = `${w} atlas[${i}]`;
    nGames++;
    tr(g.t);
    const d = diagrams[g.svg];
    if (!d) return err(at, `diagram "${g.svg}" is not in diagrams.json`);
    (g.ask || []).forEach(p => d.parts?.[p] || err(at, `part "${p}" is not in diagram "${g.svg}"`));
  });
}

// order and course
const orderSet = new Set(order);
order.forEach(id => ids.has(id) || err('topic-order.json', `lists "${id}" but there is no topics/${id}.json`));
[...ids].forEach(id => orderSet.has(id) || warn('topic-order.json', `topic "${id}" is not listed (it will appear at the end)`));
if (orderSet.size !== order.length) err('topic-order.json', 'a topic is listed twice');
for (const [sub, map] of Object.entries(course.lessons || {}))
  for (const [code, id] of Object.entries(map || {})) if (!ids.has(id)) err('course.json', `lesson ${sub} ${code} points to "${id}" but there is no such topic`);

// entrance exams
if (existsSync(join(root, 'entrance', 'bank.json'))) {
  const bank = read('entrance/bank.json');
  const qids = new Set();
  (Array.isArray(bank) ? bank : Object.values(bank)).forEach((q, i) => {
    const at = `entrance bank[${i}]`;
    if (q.id !== undefined) {
      if (qids.has(q.id)) err(at, `duplicate id "${q.id}"`);
      qids.add(q.id);
    }
    if (Array.isArray(q.o) && (!Number.isInteger(q.a) || q.a < 0 || q.a >= q.o.length)) err(at, `answer index ${q.a} is out of range`);
  });
}

for (const w of warnings) console.log('  ! ' + w);
for (const e of errors) console.log('  ✗ ' + e);
console.log(
  `content: ${ids.size} topics, ${nCards} cards, ${nQ} questions, ${nX} exam-only questions, ${nGames} games — ` +
    `${errors.length} errors, ${warnings.length} warnings`,
);
process.exit(errors.length ? 1 : 0);
