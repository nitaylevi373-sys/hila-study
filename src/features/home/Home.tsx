import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { topicTitle, useContent, type Topic } from '../../content';
import { COURSE_KEYS, courseOf, courseTopics, subjectOfTopic, type CourseKey } from '../../lib/course';
import { useLang, useT } from '../../lib/i18n';
import { knownCount, mastery, masteryTone, srsDue, started, weakTopics, wrongIds, DAY } from '../../lib/learning';
import { useSync } from '../../lib/sync';
import { progress, srs, ui, type MainProgress } from '../../state/stores';
import { Dog, Icon } from '../../ui/Art';
import { Bar, Ring, Tabs } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import { JourneyCard } from '../journey/JourneyCard';
import { SearchBox } from '../search/SearchBox';
import './home.css';

const toneVar = (m: number) => (masteryTone(m) === 'good' ? 'sage' : masteryTone(m) === 'mid' ? 'honey' : 'berry');

function Hero() {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const P = progress.use(v => v);
  const lines = lang === 'en' ? c.lines.en : c.lines.he;
  const [li, setLi] = useState(() => Math.floor(Math.random() * lines.length));
  useEffect(() => {
    const h = setInterval(() => setLi(i => (i + 1) % lines.length), 12000);
    return () => clearInterval(h);
  }, [lines.length]);
  const totalCards = c.topics.reduce((s, x) => s + x.cards.length, 0);
  const known = c.topics.reduce((s, x) => s + knownCount(P, x), 0);
  const acc = P.answered ? Math.round((100 * P.correct) / P.answered) : 0;
  return (
    <section className="hero">
      <div className="hero-line" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.h1 key={li + lang} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.45 }}>
            <Txt text={lines[li % lines.length]} />
          </motion.h1>
        </AnimatePresence>
      </div>
      <div className="hero-walk" aria-hidden="true">
        <div className="hero-dogs">
          <Dog name="leo" className="hd hd-1" />
          <Dog name="leni" className="hd hd-2" />
          <Dog name="buddy" className="hd hd-3" />
        </div>
      </div>
      <p className="hero-sub">
        {t(`${c.topics.length} נושאים, ${totalCards} כרטיסיות ו-${c.practiceQ.length} שאלות בסגנון המבחן. בוחרים נושא ומתחילים.`, `${c.topics.length} topics, ${totalCards} flashcards and ${c.practiceQ.length} exam-style questions. Pick a topic and start.`)}
      </p>
      <div className="stats hero-stats">
        <div className="stat">
          <b>
            {known}
            <small>/{totalCards}</small>
          </b>
          <span>{t('כרטיסיות שאני יודעת', 'cards I know')}</span>
        </div>
        <div className="stat">
          <b>{P.answered}</b>
          <span>{t('שאלות שפתרתי', 'questions answered')}</span>
        </div>
        <div className="stat">
          <b>{acc}%</b>
          <span>{t('דיוק כללי', 'overall accuracy')}</span>
        </div>
      </div>
    </section>
  );
}

/** "continue where you stopped": its own row above the home tabs (v31 of the old app) */
function Continue() {
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const P = progress.use(v => v);
  const last = ui.use(u => u.last);
  const lastT = last && c.byId.get(last.id);
  const tabName: Record<string, string> = { sum: t('סיכום', 'Summary'), fc: t('כרטיסיות', 'Flashcards'), quiz: t('תרגול', 'Practice'), lab: t('משחקים', 'Games') };
  if (!lastT) return null;
  return (
        <Link className="continue" to={`/topic/${lastT.id}${last!.tab && last!.tab !== 'sum' ? '/' + last!.tab : ''}`}>
          <span className="continue-play">
            <Icon.play />
          </span>
          <span className="continue-m">
            <small>{t('להמשיך מאיפה שעצרת', 'Continue where you stopped')}</small>
            <b>{topicTitle(lastT, lang)}</b>
            <span className="muted small">
              {tabName[last!.tab] || tabName.sum} · {t('שליטה', 'mastery')} {mastery(P, lastT)}%
            </span>
          </span>
          <Ring value={mastery(P, lastT)} size={46} tone={toneVar(mastery(P, lastT))} />
        </Link>
  );
}

function Actions() {
  const c = useContent();
  const t = useT();
  const P = progress.use(v => v);
  const S = srs.use(v => v);
  const due = useMemo(() => {
    const d = srsDue(c, S);
    return d.cards.length + d.qs.length;
  }, [c, S]);
  const w = wrongIds(c, P).length;
  const acts = [
    { to: '/practice', ic: <Icon.exam />, t: t('מבחן מעורב או לפי נושאים', 'Mixed or topic-based exam'), s: t('בוחרים נושאים למבחן שמתקרב, או שאלות מכל החומר', 'Pick topics for an upcoming exam, or questions from everything') },
    { to: '/review', ic: <Icon.review />, t: t('חזרה מרווחת', 'Spaced review'), s: due ? t(`${due} פריטים מחכים לחזרה היום`, `${due} items due today`) : t('אין חזרות להיום', 'Nothing due today'), n: due },
    { to: '/mistakes', ic: <Icon.mistake />, t: t('תרגול הטעויות שלי', 'Practice my mistakes'), s: w ? t(`${w} שאלות שטעיתי בהן`, `${w} questions I got wrong`) : t('אין עדיין טעויות לתרגל', 'No mistakes to practice yet'), n: w },
    { to: '/mock', ic: <Icon.clock />, t: t('מבחן מדומה עם טיימר', 'Timed mock exam'), s: t('שאלות מהנושאים החלשים או מכל החומר, עם זמן וציון', 'Questions from weak topics or all material, with time and score') },
    { to: '/exams', ic: <Icon.hospital />, t: t('מבחני קבלה לרפואה', 'Medical entrance exams'), s: t('סימולציה של קאונס, סמלווייס ומבחן כללי', 'Kaunas, Semmelweis and a general exam') },
    { to: '/cheat', ic: <Icon.sigma />, t: t('דף נוסחאות ומספרים', 'Formulas & numbers sheet'), s: t('כל מה שצריך לזכור בעל פה, בדף אחד', 'Everything to know by heart, on one page') },
  ];
  return (
    <>
      <div className="actions">
        {acts.map(a => (
          <Link key={a.to} to={a.to} className="action">
            <span className="action-ic">{a.ic}</span>
            <span className="action-m">
              <b>{a.t}</b>
              <small>{a.s}</small>
            </span>
            {a.n ? <span className="nb">{a.n}</span> : null}
          </Link>
        ))}
      </div>
    </>
  );
}

function Weak() {
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const P = progress.use(v => v);
  const wk = weakTopics(c, P, 3);
  if (!wk.length) return null;
  return (
    <section className="weak">
      <h2 className="section-title">{t('הנושאים שכדאי לחזק', 'Topics to strengthen')}</h2>
      <div className="weak-list">
        {wk.map(x => {
          const m = mastery(P, x);
          return (
            <Link key={x.id} to={`/topic/${x.id}/quiz`} className="weak-row">
              <Ring value={m} size={38} tone={toneVar(m)} label={m} />
              <span className="weak-n">{topicTitle(x, lang)}</span>
              <span className="weak-go">{t('לתרגל', 'Practice')}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function LessonRow({ topic, label, P }: { topic: Topic; label: string; P: MainProgress }) {
  const lang = useLang();
  const t = useT();
  const k = knownCount(P, topic);
  const best = P.best[topic.id];
  const m = mastery(P, topic);
  return (
    <Link to={`/topic/${topic.id}`} className="lesson">
      <span className="lesson-num" dir="ltr">
        {label}
      </span>
      <span className="lesson-m">
        <b>{topicTitle(topic, lang)}</b>
        <small dir="ltr">{lang === 'en' ? topic.title : topic.en}</small>
        <span className="lesson-meta">
          {t('כרטיסיות', 'Cards')} {k}/{topic.cards.length}
          <span>·</span>
          {best != null ? t(`שיא ${best}%`, `Best ${best}%`) : t(`${topic.quiz.length} שאלות`, `${topic.quiz.length} questions`)}
        </span>
        <Bar value={topic.cards.length ? (100 * k) / topic.cards.length : 0} />
      </span>
      {started(P, topic) && <span className={'lesson-dot tone-' + masteryTone(m)} title={`${m}%`} />}
    </Link>
  );
}

function Course() {
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const P = progress.use(v => v);
  const U = ui.use(v => v);
  const C = courseOf(c);
  const lastSub = U.last ? subjectOfTopic(c, U.last.id) : undefined;
  const cur: CourseKey = COURSE_KEYS.includes(U.hsub as CourseKey) ? (U.hsub as CourseKey) : lastSub || 'ch';
  const avg = (ts: Topic[]) => (ts.length ? Math.round(ts.reduce((a, x) => a + mastery(P, x), 0) / ts.length) : 0);
  const S = C[cur];
  const secs = [
    ...S.chapters.map(ch => {
      const nm = c.course.chapters[cur]?.[ch.n];
      return { id: `c29-${cur}-${ch.n}`, n: ch.n, title: `${t('פרק', 'Chapter')} ${ch.n}${nm ? ' · ' + (lang === 'en' ? nm[1] : nm[0]) : ''}`, items: ch.items.map(x => ({ t: x.t, label: /^\d/.test(x.num) ? x.num : '★' })) };
    }),
    ...(S.extra.length ? [{ id: `c29-${cur}-x`, n: '+', title: t('נושאים נוספים', 'More topics'), items: S.extra.map(x => ({ t: x, label: '+' })) }] : []),
  ];
  const isOpen = (id: string) => U.closed[id] === false; // chapters start closed (v30)
  const anyOpen = secs.some(s => isOpen(s.id));
  const setOpen = (ids: string[], open: boolean) => ui.update(u => ids.forEach(id => (u.closed[id] = !open)));
  const jump = (id: string) => {
    setOpen([id], true);
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  return (
    <section className="course" id="course">
      <h2 className="section-title">{t('החומר לפי הקורס', 'The material by course')}</h2>
      <div className="subjects" role="tablist">
        {COURSE_KEYS.map(k => {
          const ts = courseTopics(C[k]);
          const m = avg(ts);
          const sj = c.course.subjects[k];
          return (
            <button key={k} role="tab" aria-selected={k === cur} className={'subject' + (k === cur ? ' on' : '')} onClick={() => ui.update(u => void (u.hsub = k))}>
              <span className="subject-ic">{sj.i}</span>
              <b>{lang === 'en' ? sj.e : sj.h}</b>
              <small>
                {ts.filter(x => started(P, x)).length}/{ts.length} {t('נושאים', 'topics')} · {m}%
              </small>
              <Bar value={m} />
            </button>
          );
        })}
      </div>
      <div className="course-tools">
        <div className="chips jump">
          <span className="muted small">{t('קפיצה לפרק', 'Jump to chapter')}:</span>
          {secs.map(s => (
            <button key={s.id} className="chip" onClick={() => jump(s.id)}>
              {s.n}
            </button>
          ))}
        </div>
        <button className="btn small quiet" onClick={() => setOpen(secs.map(s => s.id), !anyOpen)}>
          <span className={'chev' + (anyOpen ? ' up' : '')}>
            <Icon.chevron />
          </span>
          {anyOpen ? t('צמצום הכול', 'Collapse all') : t('הרחבת הכול', 'Expand all')}
        </button>
      </div>
      {secs.map(s => {
        const open = isOpen(s.id);
        const ts = s.items.map(x => x.t);
        const m = avg(ts);
        return (
          <section key={s.id} id={s.id} className={'chapter' + (open ? ' open' : '')}>
            <button className="chapter-h" aria-expanded={open} onClick={() => setOpen([s.id], !open)}>
              <span className="chapter-t">{s.title}</span>
              <span className={'chapter-m tone-' + masteryTone(m)}>
                <i />
                {t('שליטה', 'Mastery')} {m}% · {ts.filter(x => started(P, x)).length}/{ts.length}
              </span>
              <span className="chev">
                <Icon.chevron />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div className="chapter-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}>
                  <div className="lessons">
                    {s.items.map(x => (
                      <LessonRow key={x.t.id} topic={x.t} label={x.label} P={P} />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
      })}
    </section>
  );
}

function BackupHint() {
  const t = useT();
  const P = progress.use(v => v);
  const bk = ui.use(u => u.bk);
  const code = useSync(s => s.code);
  if (code || !P.answered || (bk && Date.now() - bk < 7 * DAY)) return null;
  return (
    <Link to="/settings" className="note warn backup-hint">
      <b>{t('ההתקדמות נשמרת רק במכשיר הזה', 'Progress is saved only on this device')}</b>
      <span>{t('כדאי להפעיל סנכרון עם קוד אישי (ואז היא תופיע גם בטלפון וגם במחשב), או לשמור גיבוי לקובץ.', 'Turn on sync with a personal code (so it shows on your phone and computer), or save a backup file.')}</span>
    </Link>
  );
}

type HomeTab = 'study' | 'tools';

export function Home() {
  const t = useT();
  // which tab is open is saved like in the old app (ui.htab); study material is the default
  const tab: HomeTab = ui.use(u => (u.htab === 'tools' ? 'tools' : 'study'));
  const setTab = (k: HomeTab) => ui.update(u => void (u.htab = k));
  return (
    <div className="page home">
      <Hero />
      <div className="home-search">
        <SearchBox />
      </div>
      <Continue />
      <div className="home-tabs">
        <Tabs<HomeTab>
          id="home"
          value={tab}
          onChange={setTab}
          items={[
            { key: 'study', label: <>📚 {t('חומרי לימוד', 'Study material')}</> },
            { key: 'tools', label: <>🗺️ {t('המסע והכלים', 'Journey & tools')}</> },
          ]}
        />
      </div>
      {tab === 'study' ? (
        <Course />
      ) : (
        <div className="home-grid">
          <div className="home-main">
            <Actions />
            <Weak />
            <BackupHint />
          </div>
          <div className="home-side">
            <JourneyCard />
          </div>
        </div>
      )}
    </div>
  );
}
