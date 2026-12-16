import { motion } from 'motion/react';
import { Fragment, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useLang, useT } from '../../lib/i18n';
import { exams, type ExamRun } from '../../state/stores';
import { Icon } from '../../ui/Art';
import { LETTERS, Modal, petals, toast } from '../../ui/kit';
import { BYID, finishExam, fmtTime, subjName, validCur, xEx, XIMG } from './data';

/* The exam screen. The run lives in a ref (like the old global XS) and is written to storage
   every ~5 seconds, on every answer / flag / move, when leaving and when the page is hidden. */
export function ExamRunPage() {
  const [init] = useState(() => validCur(exams.get().cur));
  if (!init) return <Navigate to="/exams" replace />;
  return <Runner init={init} />;
}

/** the exam bar sticks right under the app's top bar, whatever its height on this screen */
function useTopbarHeight() {
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const el = document.querySelector('.topbar');
    if (!el) return;
    const read = () => setH(Math.round(el.getBoundingClientRect().height));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return h;
}

const sameRun = (a: ExamRun | null, b: ExamRun) => !!a && a.exam === b.exam && a.started === b.started;

function Runner({ init }: { init: ExamRun }) {
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const ex = xEx(init.exam)!;
  const r = useRef<ExamRun>(null as unknown as ExamRun);
  if (!r.current) {
    const st = structuredClone(init);
    st.part = Math.min(st.parts.length - 1, Math.max(0, Number(st.part) || 0));
    st.i = Math.min(st.parts[st.part].qs.length - 1, Math.max(0, Number(st.i) || 0));
    r.current = st;
  }
  const topH = useTopbarHeight();
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [ask, setAsk] = useState(false);
  const finished = useRef(false);
  const askRef = useRef(ask);
  askRef.current = ask;

  /* ---------- saving ---------- */
  const save = () => {
    if (finished.current) return;
    const st = r.current;
    // like the old app: only while this run is still the one in progress (not deleted or replaced meanwhile)
    if (!sameRun(exams.get().cur, st)) return;
    exams.update(d => {
      d.cur = structuredClone(st);
    });
  };

  /* ---------- actions ---------- */
  const st = r.current;
  const part = st.parts[st.part];
  const qi = part.qs[st.i];
  const q = BYID[qi.id];
  const multi = ex.parts.length > 1,
    lastPart = st.part === st.parts.length - 1,
    isLast = st.i === part.qs.length - 1;

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setAsk(false);
    const R = finishExam(r.current);
    nav('/exams/result', { replace: true });
    if (R.pass) petals(30);
  };
  const nextPart = () => {
    const s = r.current;
    s.part++;
    s.i = 0;
    save();
    bump();
    window.scrollTo(0, 0);
  };
  const choose = (k: number) => {
    const x = r.current.parts[r.current.part].qs[r.current.i];
    x.ans = x.ans === k ? null : k;
    save();
    bump();
  };
  const flag = () => {
    qi.flag = !qi.flag;
    save();
    bump();
  };
  const move = (d: number) => {
    st.i = Math.min(part.qs.length - 1, Math.max(0, st.i + d));
    save();
    bump();
    window.scrollTo(0, 0);
  };
  const jump = (k: number) => {
    st.i = k;
    save();
    bump();
  };
  const leave = () => {
    save();
    nav('/exams');
  };
  const confirm = () => {
    setAsk(false);
    if (lastPart) finish();
    else nextPart();
  };
  const timeUp = () => {
    const s = r.current;
    setAsk(false);
    if (s.part < s.parts.length - 1) {
      toast(t('נגמר הזמן לחלק הזה – עוברים לחלק הבא', 'Time is up for this part – moving on'));
      nextPart();
    } else {
      toast(t('נגמר הזמן – המבחן הוגש', 'Time is up – the exam was submitted'));
      finish();
    }
  };

  // the interval and the listeners always call the latest version of these
  const live = useRef({ save, timeUp, choose });
  live.current = { save, timeUp, choose };

  /* ---------- the clock: counts only while this screen is open ---------- */
  const shown = useRef(Math.ceil(part.left));
  useEffect(() => {
    let last = Date.now(),
      n = 0;
    const h = setInterval(() => {
      if (finished.current) return clearInterval(h);
      const now = Date.now(),
        p = r.current.parts[r.current.part];
      p.left -= (now - last) / 1000;
      last = now;
      if (++n % 10 === 0) live.current.save();
      if (p.left <= 0) {
        p.left = 0;
        live.current.timeUp();
      } else if (Math.ceil(p.left) !== shown.current) {
        shown.current = Math.ceil(p.left);
        bump();
      }
    }, 500);
    const vis = () => document.hidden && live.current.save();
    const hide = () => live.current.save();
    document.addEventListener('visibilitychange', vis);
    addEventListener('pagehide', hide);
    return () => {
      clearInterval(h);
      document.removeEventListener('visibilitychange', vis);
      removeEventListener('pagehide', hide);
      live.current.save(); // leaving the screen any other way (menu, back button)
    };
  }, []);

  /* ---------- keyboard: 1–5 or A–E picks an answer ---------- */
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (askRef.current || finished.current || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const s = r.current,
        cq = BYID[s.parts[s.part].qs[s.i].id];
      const key = e.key.toUpperCase();
      let i = ['1', '2', '3', '4', '5'].indexOf(key);
      if (i < 0) i = LETTERS.indexOf(key);
      if (i >= 0 && i < cq.o.length) live.current.choose(i);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  const done = part.qs.filter(x => x.ans !== null).length;
  const low = part.left <= 120;
  const blank = part.qs.filter(x => x.ans === null).length,
    flagged = part.qs.filter(x => x.flag).length;
  const nextLabel = isLast
    ? multi && !lastPart
      ? t('לסיים את החלק', 'Finish this part')
      : t('להגיש את המבחן', 'Submit the exam')
    : ex.back || qi.ans !== null
      ? t('הבאה', 'Next')
      : t('לדלג', 'Skip');

  let prevSubj: string | null = null;

  return (
    <div className="page xm-run">
      <div className="xm-bar" style={{ top: topH }}>
        <div className="xm-bar-in">
          <button className="btn small xm-leave" onClick={leave}>
            {t('יציאה', 'Leave')}
          </button>
          <div className="xm-prog" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={part.qs.length} aria-label={t('נענו', 'Answered')}>
            <i style={{ width: `${(done / part.qs.length) * 100}%` }} />
          </div>
          <div className={'xm-timer' + (low ? ' low' : '')} role="timer" aria-label={t('זמן שנשאר', 'Time left')}>
            <span className="xm-ic">
              <Icon.clock />
            </span>
            <span dir="ltr">{fmtTime(part.left)}</span>
          </div>
        </div>
      </div>

      <div className="xm-qhead">
        <span>
          {multi && (
            <>
              <b>
                {t('חלק', 'Part')} {st.part + 1}/{ex.parts.length}: {subjName(q.s, lang)}
              </b>
              {' · '}
            </>
          )}
          {t(`שאלה ${st.i + 1} מתוך ${part.qs.length}`, `Question ${st.i + 1} of ${part.qs.length}`)} · {subjName(q.s, lang)}
        </span>
        {ex.back && (
          <button className={'chip xm-flag' + (qi.flag ? ' on' : '')} onClick={flag} aria-pressed={qi.flag}>
            <span className="xm-ic">
              <Icon.flag />
            </span>
            {qi.flag ? t('מסומנת לחזרה', 'Flagged') : t('לסמן לחזרה', 'Flag for review')}
          </button>
        )}
      </div>

      <section className="xm-card" key={st.part + ':' + st.i}>
        <p className="xm-q" dir="ltr">
          {q.q}
        </p>
        {q.img && XIMG[q.img] && <div className="xm-img" dangerouslySetInnerHTML={{ __html: XIMG[q.img] }} />}
        <div className="xm-opts" dir="ltr">
          {qi.perm.map((oi, k) => {
            const sel = qi.ans === k;
            return (
              <motion.button key={k} className={'xm-opt' + (sel ? ' sel' : '')} onClick={() => choose(k)} aria-pressed={sel} whileTap={{ scale: 0.985 }}>
                <motion.span className="xm-l" initial={false} animate={{ scale: sel ? [1, 1.18, 1] : 1 }} transition={{ duration: 0.28 }}>
                  {LETTERS[k]}
                </motion.span>
                <span className="xm-otext">{q.o[oi]}</span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <div className="xm-nav">
        {ex.back ? (
          <button className="btn" onClick={() => move(-1)} disabled={st.i === 0}>
            <span className="xm-ic xm-dir">
              <Icon.back />
            </span>
            {t('הקודמת', 'Previous')}
          </button>
        ) : (
          <span />
        )}
        <button className="btn primary" onClick={() => (isLast ? setAsk(true) : move(1))}>
          {nextLabel}
          {!isLast && (
            <span className="xm-ic xm-dir">
              <Icon.next />
            </span>
          )}
        </button>
      </div>

      {ex.back ? (
        <nav className="xm-dots" aria-label={t('מעבר בין השאלות', 'Jump to a question')}>
          {part.qs.map((x, k) => {
            const s = BYID[x.id].s;
            const sep = s !== prevSubj;
            prevSubj = s;
            return (
              <Fragment key={x.id}>
                {sep && <div className="xm-sep">{subjName(s, lang)}</div>}
                <button
                  className={'xm-dot' + (x.ans !== null ? ' ans' : '') + (k === st.i ? ' cur' : '') + (x.flag ? ' fl' : '')}
                  onClick={() => jump(k)}
                  aria-current={k === st.i ? 'step' : undefined}
                  aria-label={t(`שאלה ${k + 1}`, `Question ${k + 1}`) + (x.ans !== null ? t(', נענתה', ', answered') : '') + (x.flag ? t(', מסומנת', ', flagged') : '')}
                >
                  {k + 1}
                </button>
              </Fragment>
            );
          })}
        </nav>
      ) : (
        <p className="xm-muted xm-noback">{t('במבחן הזה אי אפשר לחזור לשאלה קודמת.', 'In this exam you cannot go back to a previous question.')}</p>
      )}

      <Modal open={ask} onClose={() => setAsk(false)}>
        <h3>{lastPart ? t('להגיש את המבחן?', 'Submit the exam?') : t('לסיים את החלק?', 'Finish this part?')}</h3>
        <p>
          {blank ? (
            lang === 'en' ? (
              <>
                <b>{blank}</b> questions without an answer.
              </>
            ) : (
              <>
                <b>{blank}</b> שאלות בלי תשובה.
              </>
            )
          ) : (
            t('ענית על כל השאלות.', 'You answered every question.')
          )}
          {flagged ? ' ' + t(`${flagged} מסומנות לחזרה.`, `${flagged} flagged.`) : ''}
        </p>
        {!lastPart && <p className="xm-muted">{t('אחרי המעבר אי אפשר לחזור לחלק הזה.', 'After moving on you cannot return to this part.')}</p>}
        <div className="btn-row">
          <button className="btn primary" onClick={confirm}>
            {lastPart ? t('להגיש', 'Submit') : t('לחלק הבא', 'Next part')}
          </button>
          <button className="btn" onClick={() => setAsk(false)}>
            {t('עוד לא', 'Not yet')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
