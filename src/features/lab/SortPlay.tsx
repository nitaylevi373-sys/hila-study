/* Sorting game: each item goes to the right group. Only a right first pick counts. */
import { motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import type { SortGame } from '../../content';
import { useT } from '../../lib/i18n';
import { shuffle } from '../../lib/learning';
import { Feedback, LabHead, LabProgress, LabResults, LT, finishGame, pop, shake, useArrow } from './common';

export function SortPlay({ set, topicId, idx, onAgain, onAll }: { set: SortGame; topicId: string; idx: number; onAgain: () => void; onAll: () => void }) {
  const t = useT();
  const arrow = useArrow();
  const deck = useMemo(() => shuffle(set.items), [set]);
  const keys = Object.keys(set.bins);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState<SortGame['items']>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const bins = useRef<Record<string, HTMLButtonElement | null>>({});
  const next = useRef<HTMLButtonElement>(null);

  if (done)
    return (
      <LabResults
        score={score}
        n={deck.length}
        onAgain={onAgain}
        onAll={onAll}
        review={
          miss.length > 0 &&
          miss.map((it, k) => (
            <div className="lab-review-item" key={k}>
              <LT s={it[0]} /> {arrow} <b className="c"><LT s={set.bins[it[1]]} /></b>
            </div>
          ))
        }
      />
    );

  const it = deck[i];
  const last = i === deck.length - 1;
  const ok = pick === it[1];
  const why = it[2] || set.why?.[it[1]] || '';

  const choose = (k: string) => {
    if (pick) return;
    setPick(k);
    if (k === it[1]) setScore(s => s + 1);
    else {
      setMiss(m => [...m, it]);
      shake(bins.current[k]);
    }
    pop(bins.current[it[1]]);
    requestAnimationFrame(() => next.current?.focus({ preventScroll: true }));
  };
  const advance = () => {
    if (last) {
      finishGame(topicId, 'sort', idx, score, deck.length);
      setDone(true);
      return;
    }
    setPick(null);
    setI(i + 1);
    /* the "next" button is gone: keep keyboard focus on the bins */
    requestAnimationFrame(() => bins.current[keys[0]]?.focus({ preventScroll: true }));
  };

  return (
    <section className="panel lab-play">
      <LabHead left={t(`פריט ${i + 1} מתוך ${deck.length}`, `Item ${i + 1} of ${deck.length}`)} right={t(`נכונות: ${score}`, `Correct: ${score}`)} />
      <LabProgress i={i} n={deck.length} />
      <LT as="div" className="lab-q" s={set.t} />
      <motion.div key={i} className="lab-specimen" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
        <LT s={it[0]} />
      </motion.div>
      <div className={'lab-bins' + (keys.length > 3 ? ' many' : '')}>
        {keys.map(k => (
          <button
            key={k}
            ref={el => {
              bins.current[k] = el;
            }}
            className={'lab-bin' + (pick && k === it[1] ? ' ok' : pick === k ? ' no' : '')}
            disabled={!!pick}
            onClick={() => choose(k)}
          >
            <LT s={set.bins[k]} />
          </button>
        ))}
      </div>
      {pick && (
        <>
          <Feedback tone={ok ? 'ok' : 'no'} key={'f' + i}>
            <b>
              {ok ? (
                t('נכון!', 'Correct!')
              ) : (
                <>
                  {t('לא בדיוק. התשובה:', 'Not quite. The answer:')} <LT s={set.bins[it[1]]} />
                </>
              )}
            </b>
            {why && <LT as="div" className="lab-fb-t" s={why} />}
          </Feedback>
          <div className="btn-row">
            <button className="btn primary" ref={next} onClick={advance}>
              {last ? t('לתוצאות ←', 'To results →') : t('הבא ←', 'Next →')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
