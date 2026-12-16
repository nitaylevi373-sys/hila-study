import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { topicTitle, useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { search } from '../../lib/search';
import { PageHead } from '../../ui/kit';
import { Quiz } from '../quiz/Quiz';
import { NotFound } from '../shell/NotFound';
import { FlipCard } from '../topic/Flashcards';
import { entryLink, ResultList, SearchBox } from './SearchBox';

const lastSearch = () => sessionStorage.getItem('hila-last-search') || '';
const backToSearch = () => `/search?q=${encodeURIComponent(lastSearch())}`;

/** /search?q= — the search field and every result */
export function SearchPage() {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const q = sp.get('q') || '';
  const res = useMemo(() => search(c, lang, q), [c, lang, q]);
  return (
    <div className="page read">
      <PageHead back="/" title={t('חיפוש', 'Search')} sub={res ? t(`${res.total} תוצאות ל-"${q}"`, `${res.total} results for “${q}”`) : undefined} />
      <SearchBox key={q} initial={q} autoFocus={!q} />
      {res && (
        <div className="panel sr-page">
          {res.total ? (
            <ResultList
              res={res}
              onPick={e => {
                sessionStorage.setItem('hila-last-search', q);
                nav(entryLink(e, res.terms));
              }}
            />
          ) : (
            <p className="sr-none">{t('לא מצאתי כלום. נסי מילה אחרת, בעברית או באנגלית', 'Nothing found. Try another word, in English or Hebrew')}</p>
          )}
        </div>
      )}
    </div>
  );
}

/** one flashcard opened from the search */
export function SearchCard() {
  const { topic: tid = '', idx = '' } = useParams();
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const topic = c.byId.get(tid);
  const card = topic?.cards[+idx];
  if (!topic || !card) return <NotFound />;
  return (
    <div className="page read">
      <PageHead back={backToSearch()} backLabel={t('חזרה לחיפוש', 'Back to search')} title={topicTitle(topic, lang)} sub={topic.en} subEn />
      <div className="fc-wrap">
        <FlipCard front={card[0]} back={card[1]} />
      </div>
      <div className="btn-row">
        <button className="btn primary" onClick={() => nav(`/topic/${topic.id}`)}>
          {t('לסיכום הנושא', 'To the topic summary')}
        </button>
        <button className="btn" onClick={() => nav(`/topic/${topic.id}/fc`)}>
          {t('לכל הכרטיסיות בנושא', 'All cards in this topic')}
        </button>
      </div>
    </div>
  );
}

/** one question opened from the search */
export function SearchQuestion() {
  const { qid = '' } = useParams();
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const q = c.qById.get(decodeURIComponent(qid));
  const list = useMemo(() => (q ? [q] : []), [q]);
  if (!q) return <NotFound />;
  const topic = c.byId.get(q.topicId)!;
  return (
    <div className="page read">
      <PageHead back={backToSearch()} backLabel={t('חזרה לחיפוש', 'Back to search')} title={topicTitle(topic, lang)} sub={t('שאלה מהחיפוש', 'Question from search')} />
      <Quiz list={list} />
      <div className="btn-row">
        <button className="btn" onClick={() => nav(`/topic/${topic.id}/quiz`)}>
          {t('לכל השאלות בנושא', 'All questions in this topic')}
        </button>
      </div>
    </div>
  );
}
