import { motion, useMotionValue, useTransform, animate } from 'motion/react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Topic } from '../../content';
import { useT } from '../../lib/i18n';
import { recordCard, resetCards, shuffle } from '../../lib/learning';
import { progress } from '../../state/stores';
import { Dog, Lily } from '../../ui/Art';
import { Bar, petals } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import './cards.css';

/** a card that flips on tap/space. Swipe toward "knew it" / "not yet" when `onSwipe` is given. */
export function FlipCard({ front, back, onSwipe, tag }: { front: string; back: string; onSwipe?: (ok: boolean) => void; tag?: string }) {
  const t = useT();
  const [flipped, setFlipped] = useState(false);
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);
  const okGlow = useTransform(x, [0, 120], [0, 1]);
  const noGlow = useTransform(x, [-120, 0], [1, 0]);
  useEffect(() => {
    setFlipped(false);
    x.set(0);
  }, [front, x]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped(f => !f);
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div className="fc-stage">
      <motion.div
        className="fc-drag"
        style={{ x, rotate }}
        drag={onSwipe ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.9}
        onDragEnd={(_, info) => {
          if (!onSwipe) return;
          if (Math.abs(info.offset.x) > 110) {
            const ok = info.offset.x > 0;
            animate(x, ok ? 600 : -600, { duration: 0.2 }).then(() => onSwipe(ok));
          }
        }}
      >
        <button className={'fc' + (flipped ? ' on' : '')} onClick={() => setFlipped(f => !f)} aria-label={t('להפוך את הכרטיס', 'Flip the card')}>
          <span className="fc-in">
            <span className="fc-face fc-front">
              {tag && <span className="fc-tag">{tag}</span>}
              <Txt dir="auto" text={front} />
              <Dog className="fc-dog" name="leo" />
            </span>
            <span className="fc-face fc-back">
              <Txt dir="auto" text={back} />
            </span>
          </span>
          {onSwipe && (
            <>
              <motion.span className="fc-glow ok" style={{ opacity: okGlow }} />
              <motion.span className="fc-glow no" style={{ opacity: noGlow }} />
            </>
          )}
        </button>
      </motion.div>
      <p className="fc-hint">{onSwipe ? t('לחצי על הכרטיס כדי להפוך אותו · אפשר גם להחליק', 'Tap the card to flip it · you can also swipe') : t('לחצי על הכרטיס כדי להפוך אותו', 'Tap the card to flip it')}</p>
    </div>
  );
}

export function Flashcards({ topic }: { topic: Topic }) {
  const t = useT();
  const nav = useNavigate();
  const knownArr = progress.use(p => p.cards[topic.id]);
  const known = (knownArr || []).length;
  const total = topic.cards.length;
  const makeDeck = (all: boolean) => {
    const k = new Set(progress.get().cards[topic.id] || []);
    return shuffle(topic.cards.map((_, i) => i).filter(i => all || !k.has(i)));
  };
  const [deck, setDeck] = useState<number[]>(() => makeDeck(false));
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    if (!deck.length && known === total && total && !celebrated) {
      petals(30);
      setCelebrated(true);
    }
  }, [deck.length, known, total, celebrated]);

  const answer = (ok: boolean) => {
    const [i, ...rest] = deck;
    recordCard(topic.id, i, ok);
    if (!ok) rest.splice(Math.min(3, rest.length), 0, i); // comes back soon
    setDeck(rest);
  };

  if (!deck.length)
    return (
      <section className="panel empty">
        <Lily className="art" />
        <h3>{t('סיימת את כל הכרטיסיות בנושא הזה!', 'You finished all the cards in this topic!')}</h3>
        <p className="muted">{t(`${known}/${total} מסומנות כ"ידעתי".`, `${known}/${total} marked as “I knew it”.`)}</p>
        <div className="btn-row">
          <button className="btn primary" onClick={() => nav(`/topic/${topic.id}/quiz`)}>
            {t('לתרגול שאלות', 'To practice questions')}
          </button>
          <button className="btn" onClick={() => setDeck(makeDeck(true))}>
            {t('לעבור שוב על הכל', 'Go through everything again')}
          </button>
          <button
            className="btn bad"
            onClick={() => {
              resetCards(topic.id);
              setCelebrated(false);
              setDeck(shuffle(topic.cards.map((_, i) => i)));
            }}
          >
            {t('לאפס את הכרטיסיות', 'Reset the cards')}
          </button>
        </div>
      </section>
    );

  const c = topic.cards[deck[0]];
  return (
    <div className="fc-wrap">
      <div className="fc-top">
        <span>
          {t('נשארו בחפיסה', 'Left in deck')}: <b>{deck.length}</b>
        </span>
        <span className="fc-known">
          {t('יודעת', 'Known')}: {known}/{total}
          <Bar value={(100 * known) / total} />
        </span>
        <button className="btn small quiet" onClick={() => setDeck(makeDeck(true))}>
          {t('כל הכרטיסיות', 'All cards')}
        </button>
      </div>
      <FlipCard key={deck[0] + ':' + deck.length} front={c[0]} back={c[1]} onSwipe={answer} />
      <div className="btn-row fc-btns">
        <button className="btn bad" onClick={() => answer(false)}>
          {t('עוד לא', 'Not yet')} ✗
        </button>
        <button className="btn good" onClick={() => answer(true)}>
          {t('ידעתי', 'I knew it')} ✓
        </button>
      </div>
    </div>
  );
}
