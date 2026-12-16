import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { explanation, topicTitle, useContent, type Question } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { PASS, recordAnswer, recordBest, shuffle, verdict } from '../../lib/learning';
import { Dog, Lily } from '../../ui/Art';
import { LETTERS, petals } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import './quiz.css';

export interface QuizResult {
  score: number;
  total: number;
  pct: number;
  timeUp: boolean;
  seconds: number;
}

interface Props {
  list: Question[];
  /** when set and the list is the topic's whole practice, the best score is saved */
  topicId?: string | null;
  showTag?: boolean;
  /** seconds for a timed exam */
  limit?: number;
  onFinish?: (r: QuizResult) => void;
}

/** the question engine (old startQuiz / renderQ / answer / finishQuiz) */
export function Quiz(props: Props) {
  const [session, setSession] = useState({ list: props.list, topicId: props.topicId ?? null, n: 0 });
  useEffect(() => {
    setSession({ list: props.list, topicId: props.topicId ?? null, n: 0 });
  }, [props.list, props.topicId]);
  return (
    <QuizRun
      key={session.n}
      {...props}
      list={session.list}
      topicId={session.topicId}
      restart={(list, topicId) => setSession(s => ({ list, topicId, n: s.n + 1 }))}
    />
  );
}

function QuizRun({ list, topicId, showTag, limit, onFinish, restart }: Props & { restart: (l: Question[], topicId: string | null) => void }) {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<Question[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<QuizResult | null>(null);
  const started = useRef(Date.now());
  const [left, setLeft] = useState(limit ?? 0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const q = list[i];

  const finish = useCallback(
    (finalScore: number, finalWrong: Question[], timeUp = false) => {
      const pct = list.length ? Math.round((100 * finalScore) / list.length) : 0;
      const topic = topicId ? c.byId.get(topicId) : null;
      if (topic && list.length === topic.quiz.length) recordBest(topic.id, pct);
      const r = { score: finalScore, total: list.length, pct, timeUp, seconds: Math.round((Date.now() - started.current) / 1000) };
      setWrong(finalWrong);
      setDone(r);
      onFinish?.(r);
      if (pct >= PASS) petals(pct >= 90 ? 45 : 25);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [c, list, topicId, onFinish],
  );

  // timer for the mock exam
  useEffect(() => {
    if (!limit || done) return;
    const h = setInterval(() => {
      const l = Math.max(0, limit - Math.round((Date.now() - started.current) / 1000));
      setLeft(l);
      if (l <= 0) {
        clearInterval(h);
        // unanswered questions count as mistakes
        const from = picked !== null ? i + 1 : i;
        finish(score, [...wrong, ...list.slice(from)], true);
      }
    }, 500);
    return () => clearInterval(h);
  }, [limit, done, picked, i, score, wrong, list, finish]);

  const answer = (k: number) => {
    if (picked !== null || !q) return;
    const ok = k === q.a;
    setPicked(k);
    recordAnswer(q, ok);
    if (ok) setScore(s => s + 1);
    else setWrong(w => [...w, q]);
    setTimeout(() => {
      const b = nextRef.current;
      if (!b) return;
      b.focus({ preventScroll: true });
      // on small screens bring the explanation and the Next button into view
      const r = b.getBoundingClientRect();
      if (r.bottom > innerHeight - 80) b.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    }, 260);
  };
  const next = () => {
    if (i + 1 >= list.length) finish(score, wrong);
    else {
      setI(i + 1);
      setPicked(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // keyboard: 1–5 or A–E to answer, Enter for next
  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey || !q) return;
      const key = e.key.toUpperCase();
      let k = ['1', '2', '3', '4', '5'].indexOf(key);
      if (k < 0) k = LETTERS.indexOf(key);
      if (picked === null && k >= 0 && k < q.o.length) answer(k);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (done) return <QuizResults r={done} list={list} wrong={wrong} topicId={topicId} restart={restart} />;
  if (!q) return null;
  const pct = (100 * i) / list.length;
  const tq = c.byId.get(q.topicId)!;
  const last = i === list.length - 1;

  return (
    <div className="quiz">
      {limit ? (
        <div className={'qz-timer' + (left < 120 ? ' low' : '')} role="timer">
          <span>{t('זמן שנשאר', 'Time left')}</span>
          <b>{String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</b>
        </div>
      ) : null}
      <div className="qz-head">
        <span>{t(`שאלה ${i + 1} מתוך ${list.length}`, `Question ${i + 1} of ${list.length}`)}</span>
        {showTag && <span className="qz-tag">{topicTitle(tq, lang)}</span>}
        <span>{t(`נכונות: ${score}`, `Correct: ${score}`)}</span>
      </div>
      <div className="qz-track">
        <div className="bar">
          <i style={{ width: pct + '%' }} />
        </div>
        <Dog className="qz-dog" name="leo" style={{ insetInlineStart: `calc(${pct}% - 14px)` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.section key={i} className="panel qz-card" initial={{ opacity: 0, x: lang === 'en' ? 14 : -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          <Txt as="p" className="qz-q" dir="ltr" text={q.q} />
          <div className="qz-opts" dir="ltr">
            {q.o.map((o, k) => {
              const state = picked === null ? '' : k === q.a ? ' ok' : k === picked ? ' no' : ' dim';
              return (
                <motion.button key={k} className={'opt' + state} disabled={picked !== null} onClick={() => answer(k)} animate={picked === k && k !== q.a ? { x: [0, -6, 6, -4, 4, 0] } : picked !== null && k === q.a ? { scale: [1, 1.025, 1] } : undefined} transition={{ duration: 0.35 }}>
                  <span className="l">{LETTERS[k]}</span>
                  <Txt text={o} />
                </motion.button>
              );
            })}
          </div>
          {picked !== null && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <div className={'note qz-ex ' + (picked === q.a ? 'ok' : 'no')}>
                <b>{picked === q.a ? t('נכון!', 'Correct!') : t(`לא בדיוק. התשובה הנכונה: ${LETTERS[q.a]}`, `Not quite. The correct answer: ${LETTERS[q.a]}`)}</b>
                <Txt as="div" text={explanation(q, lang)} />
              </div>
              <div className="btn-row">
                <button ref={nextRef} className="btn primary" onClick={next}>
                  {last ? t('לתוצאות', 'See results') : t('לשאלה הבאה', 'Next question')}
                </button>
              </div>
            </motion.div>
          )}
        </motion.section>
      </AnimatePresence>
    </div>
  );
}

function QuizResults({ r, list, wrong, topicId, restart }: { r: QuizResult; list: Question[]; wrong: Question[]; topicId?: string | null; restart: (l: Question[], topicId: string | null) => void }) {
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const c = useContent();
  return (
    <motion.section className="panel qz-result" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
      <Lily className="qz-lily" />
      {r.timeUp && <p className="qz-pass no">{t('הזמן נגמר', 'Time is up')}</p>}
      <div className="qz-big">{r.pct}%</div>
      <h3>
        {t(`${r.score} מתוך ${r.total}`, `${r.score} of ${r.total}`)} · {verdict(r.pct, t)}
      </h3>
      <p className={'qz-pass ' + (r.pct >= PASS ? 'ok' : 'no')}>{r.pct >= PASS ? t('עברת את רף המעבר (70%)', 'You passed the 70% pass mark') : t('רף המעבר: 70%', 'Pass mark: 70%')}</p>
      <div className="btn-row">
        {wrong.length > 0 && (
          <button className="btn primary" onClick={() => restart(shuffle(wrong), null)}>
            {t(`לתרגל רק את ${wrong.length} הטעויות`, `Practice only the ${wrong.length} mistakes`)}
          </button>
        )}
        <button className="btn" onClick={() => restart(shuffle(list), topicId ?? null)}>
          {t('שוב, בסדר אחר', 'Again, in a different order')}
        </button>
        <button className="btn quiet" onClick={() => nav('/')}>
          {t('לדף הבית', 'Home')}
        </button>
      </div>
      {wrong.length > 0 && (
        <div className="qz-review">
          <h3>{t('על מה כדאי לחזור', 'What to review')}</h3>
          {wrong.map(q => (
            <div key={q.id} className="qz-wrong">
              <Txt as="div" dir="ltr" className="ltr" text={q.q} />
              <div className="qz-right ltr" dir="ltr">
                ✓ <Txt text={q.o[q.a]} />
              </div>
              <Txt as="div" className="muted small" text={explanation(q, lang)} />
              <Link className="qz-topic" to={`/topic/${q.topicId}`}>
                {topicTitle(c.byId.get(q.topicId)!, lang)}
              </Link>
            </div>
          ))}
        </div>
      )}
    </motion.section>
  );
}
