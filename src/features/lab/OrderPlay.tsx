/* "What's the order?": tap the steps in order. A step counts only if it was found without a slip. */
import { motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import type { OrderGame } from '../../content';
import { useT } from '../../lib/i18n';
import { shuffle } from '../../lib/learning';
import { Feedback, LabHead, LabProgress, LabResults, LT, finishGame, shake } from './common';

export function OrderPlay({ set, topicId, idx, onAgain, onAll }: { set: OrderGame; topicId: string; idx: number; onAgain: () => void; onAll: () => void }) {
  const t = useT();
  const n = set.steps.length;
  const pool = useMemo(() => shuffle(set.steps.map((_, k) => k)), [set]);
  const [pos, setPos] = useState(0);
  const [score, setScore] = useState(0);
  const [slip, setSlip] = useState(false);
  const [miss, setMiss] = useState(0); // counts wrong taps, only to re-show the "not yet" note
  const [done, setDone] = useState(false);
  const btns = useRef<Record<number, HTMLButtonElement | null>>({});

  if (done) return <LabResults score={score} n={n} onAgain={onAgain} onAll={onAll} />;

  const left = pool.filter(k => k >= pos);
  const complete = pos >= n;

  const choose = (k: number) => {
    if (k === pos) {
      if (!slip) setScore(s => s + 1);
      setPos(pos + 1);
      setSlip(false);
      setMiss(0);
      /* the tapped button is gone: keep keyboard focus on the first remaining step */
      const nextFirst = pool.find(x => x > pos);
      if (nextFirst != null) requestAnimationFrame(() => btns.current[nextFirst]?.focus({ preventScroll: true }));
    } else {
      setSlip(true);
      setMiss(m => m + 1);
      shake(btns.current[k]);
    }
  };

  return (
    <section className="panel lab-play">
      <LabHead left={t(`שלב ${Math.min(pos + 1, n)} מתוך ${n}`, `Step ${Math.min(pos + 1, n)} of ${n}`)} right={t(`בניסיון ראשון: ${score}`, `First try: ${score}`)} />
      <LabProgress i={pos} n={n} />
      <LT as="div" className="lab-q" s={set.t} />
      <ol className="lab-seq">
        {set.steps.slice(0, pos).map((s, k) => (
          <motion.li key={k} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.22 }}>
            <span className="lab-n">{k + 1}</span>
            <LT s={s} />
          </motion.li>
        ))}
        {!complete && (
          <li className="next">
            <span className="lab-n">{pos + 1}</span>
            <span>{t('מה בא עכשיו?', 'What comes next?')}</span>
          </li>
        )}
      </ol>
      {!complete && (
        <div className="lab-steps">
          {left.map(k => (
            <button
              key={k}
              ref={el => {
                btns.current[k] = el;
              }}
              className="lab-step"
              onClick={() => choose(k)}
            >
              <LT s={set.steps[k]} />
            </button>
          ))}
        </div>
      )}
      {!complete && miss > 0 && (
        <Feedback tone="no" key={'m' + miss}>
          <b>{t('עוד לא.', 'Not yet.')}</b> {t('השלב הזה מגיע בהמשך. נסי שלב אחר.', 'This step comes later. Try another one.')}
        </Feedback>
      )}
      {complete && (
        <>
          <Feedback tone="ok">
            <b>{t('הרצף הושלם!', 'Sequence complete!')}</b>
            {set.note && <LT as="div" className="lab-fb-t" s={set.note} />}
          </Feedback>
          <div className="btn-row">
            <button
              className="btn primary"
              autoFocus
              onClick={() => {
                finishGame(topicId, 'order', idx, score, n);
                setDone(true);
              }}
            >
              {t('לתוצאה ←', 'To result →')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
