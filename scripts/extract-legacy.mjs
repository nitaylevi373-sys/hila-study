// One-time migration: reads the old single-file app (legacy/index-v30.html), runs its scripts in a
// sandbox with a fake DOM, and writes every piece of content into src/content/ as JSON.
// The data is taken exactly as the old app had it after loading (same order, same answer positions,
// same ids), so the saved progress of the old app keeps pointing at the same cards and questions.
//
// Usage: node scripts/extract-legacy.mjs legacy/index-v30.html
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const src = process.argv[2] || 'legacy/index-v30.html';
const OUT = path.resolve('src/content');
const html = fs.readFileSync(src, 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

function run(lang) {
  const stub = () => new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => '';
      if (k === 'length') return 0;
      if (k === Symbol.iterator) return function* () {};
      if (k === 'then') return undefined;
      return stub();
    },
    set: () => true, apply: () => stub(), construct: () => stub(), has: () => true,
  });
  const store = lang === 'en' ? { 'hila-premed-v1-lang': 'en' } : {};
  const localStorage = {
    getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i], get length() { return Object.keys(store).length; },
  };
  const ctx = {
    console, localStorage, sessionStorage: localStorage, document: stub(), matchMedia: () => ({ matches: false }),
    setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, addEventListener() {},
    innerWidth: 1200, innerHeight: 800, location: stub(), navigator: stub(), MutationObserver: function () { return { observe() {} }; },
    NodeFilter: {}, Blob: function () {}, URL: stub(), FileReader: function () {}, scrollTo() {}, scrollY: 0,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  scripts.forEach((s, i) => {
    try { vm.runInContext(s, ctx, { filename: 'script' + i }); } catch (e) { throw new Error(`script ${i}: ${e.message}`); }
  });
  return vm.runInContext(`({
    TOPICS: TOPICS.map(t => ({id:t.id, subject:t.subject, group:t.group, title:t.title, en:t.en, summary:t.summary, cards:t.cards,
      quiz:t.quiz.map(q => ({q:q.q, o:q.o, a:q.a, e:q.e})), exam:t.exam.map(q => ({q:q.q, o:q.o, a:q.a, e:q.e}))})),
    SUBJECTS, SUM_EN, EXP_EN, CHEAT, CHEAT_EN, CHEAT20, DATA_HE, DATA_EN, LINES, LINES_EN, UI_EN, LAB, SV, FORMS, CH29, EXTRA29, PEST_LINES,
    XBANK, XTOP, XEX, XSUBJ, XIMG, JPLAN, JNAMES, JTOPIC, JSUB, JKIND, JTASK, JEXAMS, JPTS, JLEVELS, VOUCHERS, WARDROBE, JWEAR0, JDOGN, JCHEER, JFLOWERS
  })`, ctx);
}

const he = run('he');
const en = run('en');

const write = (file, data) => {
  const p = path.join(OUT, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 1) + '\n');
};

/* ---------- topics: one file each ---------- */
fs.rmSync(path.join(OUT, 'topics'), { recursive: true, force: true });
he.TOPICS.forEach((t, i) => {
  const e = en.TOPICS[i];
  if (e.id !== t.id) throw new Error('topic order differs between languages');
  t.quiz.forEach((q, k) => { if (q.a !== e.quiz[k].a || q.q !== e.quiz[k].q) throw new Error('quiz differs: ' + t.id + '-' + k); });
  const topic = {
    id: t.id,
    subject: t.subject,
    group: t.group,
    title: t.title,
    en: t.en,
    summary: t.summary,
    summaryEn: he.SUM_EN[t.id] || '',
    cards: t.cards,
    quiz: t.quiz.map((q, k) => ({ q: q.q, o: q.o, a: q.a, e: q.e, eEn: (he.EXP_EN[t.id] || [])[k] || '' })),
  };
  if (t.exam.length) topic.exam = t.exam.map((q, k) => ({ q: q.q, o: q.o, a: q.a, e: q.e, eEn: e.exam[k].e }));
  if (he.LAB[t.id]) topic.lab = he.LAB[t.id];
  write(`topics/${t.id}.json`, topic);
});
write('topic-order.json', he.TOPICS.map(t => t.id));

/* ---------- shared content ---------- */
write('subjects.json', he.SUBJECTS.map((s, i) => ({ id: s.id, he: s.name, en: en.SUBJECTS[i].name })));
write('course.json', { chapters: he.CH29, extra: he.EXTRA29, lessons: he.JTOPIC, names: he.JNAMES, subjects: he.JSUB });
write('formulas.json', he.FORMS);
write('cheat-sheet.json', { he: he.CHEAT + he.CHEAT20.he, en: he.CHEAT_EN + he.CHEAT20.en });
write('lines.json', {
  he: he.LINES, en: he.LINES_EN,
  buddy: he.PEST_LINES.map(l => ({ he: l, en: he.UI_EN[l] || l })),
});
const labEn = {};
he.DATA_HE.forEach((h, i) => { if (he.DATA_EN[i] != null && h !== he.DATA_EN[i]) labEn[h] = he.DATA_EN[i]; });
write('lab-en.json', labEn);
write('diagrams.json', he.SV);

/* ---------- entrance exams ---------- */
write('entrance/bank.json', he.XBANK);
write('entrance/topics.json', he.XTOP);
write('entrance/images.json', he.XIMG);
write('entrance/exams.json', he.XEX.map((x, i) => {
  const y = en.XEX[i];
  return { id: x.id, badge: x.badge, color: x.color, name: x.name, place: { he: x.place, en: y.place },
    parts: x.parts, back: x.back, neg: x.neg, target: x.target, rules: { he: x.rules, en: y.rules } };
}));

/* ---------- my journey ---------- */
write('journey/plan.json', he.JPLAN);
write('journey/config.json', {
  kinds: he.JKIND, tasks: he.JTASK, exams: he.JEXAMS, points: he.JPTS, levels: he.JLEVELS,
  cheers: he.JCHEER, flowers: he.JFLOWERS, dogNames: he.JDOGN, startWear: he.JWEAR0,
});
write('journey/vouchers.json', he.VOUCHERS);
write('journey/wardrobe.json', he.WARDROBE);

const n = he.TOPICS.length, cards = he.TOPICS.reduce((s, t) => s + t.cards.length, 0), qs = he.TOPICS.reduce((s, t) => s + t.quiz.length, 0);
console.log(`wrote ${n} topics, ${cards} cards, ${qs} questions, ${he.XBANK.length} entrance questions to ${OUT}`);
