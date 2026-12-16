import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { topicTitle, useContent, type Topic } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { recordCard, shuffle, srsDue, srsSoon } from '../../lib/learning';
import { srs } from '../../state/stores';
import { Lily } from '../../ui/Art';
import { PageHead } from '../../ui/kit';
import { Quiz } from '../quiz/Quiz';
import { FlipCard } from '../topic/Flashcards';

/** spaced review: items come back after 1, 3, 7 and 14 days */
export function Review() {
  const c = useContent();
  const t = useT();
  const S = srs.use(v => v);
  const due = useMemo(() => srsDue(c, S), [c, S]);
  const [mode, setMode] = useState<null | 'cards' | 'qs'>(null);
  // the lists are fixed when a round starts
  const [deck, setDeck] = useState<{ t: Topic; i: number }[]>([]);
  const [qs, setQs] = useState(due.qs);
  const [stats, setStats] = useState({ done: 0, total: 0 });

  return (
    <div className="page read">
      <PageHead back="/" title={t('חזרה מרווחת', 'Spaced review')} sub={t('מה שכדאי לרענן היום, כדי שיישאר בזיכרון לטווח ארוך', 'What to refresh today, so it stays in long-term memory')} />
      {!mode && (
        <section className="panel">
          <p>{t('כרטיסייה שסימנת "עוד לא" או שאלה שטעית בה חוזרת אחרי יום, אחר כך אחרי 3, 7 ו-14 ימים. כשעונים נכון בכל הסבבים, הפריט יוצא מהרשימה. כך זוכרים לטווח ארוך.', 'A card you marked "not yet" or a question you got wrong comes back after 1 day, then 3, 7 and 14 days. Answer it right every time and it leaves the list. This is how things stay in long-term memory.')}</p>
          <div className="stats" style={{ margin: '18px 0 6px' }}>
            <div className="stat">
              <b>{due.cards.length}</b>
              <span>{t('כרטיסיות לחזרה', 'cards due')}</span>
            </div>
            <div className="stat">
              <b>{due.qs.length}</b>
              <span>{t('שאלות לחזרה', 'questions due')}</span>
            </div>
            <div className="stat">
              <b>{srsSoon(S)}</b>
              <span>{t('בשבוע הקרוב', 'coming this week')}</span>
            </div>
          </div>
          <div className="btn-row">
            {due.cards.length > 0 && (
              <button
                className="btn primary"
                onClick={() => {
                  setDeck(shuffle(due.cards));
                  setStats({ done: 0, total: due.cards.length });
                  setMode('cards');
                }}
              >
                {t('לחזור על הכרטיסיות', 'Review cards')} ({due.cards.length})
              </button>
            )}
            {due.qs.length > 0 && (
              <button
                className="btn primary"
                onClick={() => {
                  setQs(shuffle(due.qs));
                  setMode('qs');
                }}
              >
                {t('לחזור על השאלות', 'Review questions')} ({due.qs.length})
              </button>
            )}
          </div>
          {!due.cards.length && !due.qs.length && <p className="muted" style={{ textAlign: 'center', marginTop: 8 }}>{t('אין היום מה לחזור עליו. אפשר ללמוד נושא חדש.', 'Nothing to review today. Time to learn something new.')}</p>}
        </section>
      )}
      {mode === 'qs' && (
        <>
          <button className="btn small quiet" onClick={() => setMode(null)} style={{ marginBottom: 10 }}>
            {t('חזרה לסיכום החזרות', 'Back to the review summary')}
          </button>
          <Quiz list={qs} showTag />
        </>
      )}
      {mode === 'cards' && <CardRound deck={deck} setDeck={setDeck} stats={stats} setStats={setStats} onDone={() => setMode(null)} />}
    </div>
  );
}

function CardRound({ deck, setDeck, stats, setStats, onDone }: { deck: { t: Topic; i: number }[]; setDeck: (d: { t: Topic; i: number }[]) => void; stats: { done: number; total: number }; setStats: (s: { done: number; total: number }) => void; onDone: () => void }) {
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  if (!deck.length)
    return (
      <section className="panel empty">
        <Lily className="art" />
        <h3>{t('סיימת את החזרה על הכרטיסיות!', 'Card review finished!')}</h3>
        <p className="muted">
          {stats.done}/{stats.total}
        </p>
        <div className="btn-row">
          <button className="btn primary" onClick={onDone}>
            {t('חזרה לחזרה המרווחת', 'Back to spaced review')}
          </button>
          <button className="btn" onClick={() => nav('/')}>
            {t('לדף הבית', 'Home')}
          </button>
        </div>
      </section>
    );
  const { t: topic, i } = deck[0];
  const answer = (ok: boolean) => {
    const [first, ...rest] = deck;
    recordCard(first.t.id, first.i, ok);
    if (ok) setStats({ ...stats, done: stats.done + 1 });
    else rest.splice(Math.min(3, rest.length), 0, first);
    setDeck(rest);
  };
  return (
    <div className="fc-wrap">
      <div className="fc-top">
        <span>
          {t('נשארו', 'Left')}: <b>{deck.length}</b>
        </span>
      </div>
      <FlipCard key={topic.id + i + ':' + deck.length} tag={topicTitle(topic, lang)} front={topic.cards[i][0]} back={topic.cards[i][1]} onSwipe={answer} />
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
