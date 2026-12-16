import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { topicTitle, useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { hlite, search, snippet, type Entry, type Results } from '../../lib/search';
import { Icon } from '../../ui/Art';
import './search.css';

export const entryLink = (e: Entry, terms: string[]) => {
  if (e.k === 'topic') return `/topic/${e.t.id}`;
  if (e.k === 'sum') return `/topic/${e.t.id}?hl=${encodeURIComponent(terms.join(' '))}`;
  if (e.k === 'card') return `/search/card/${e.t.id}/${e.i}`;
  return `/search/q/${encodeURIComponent(e.q.id)}`;
};

/** grouped result list; `cap` limits each group (suggestions) */
export function ResultList({ res, cap, onPick, sel }: { res: Results; cap?: boolean; onPick: (e: Entry) => void; sel?: number }) {
  const t = useT();
  const lang = useLang();
  const sections: [keyof Results, string, number][] = [
    ['topic', t('נושאים', 'Topics'), 5],
    ['card', t('כרטיסיות', 'Flashcards'), 6],
    ['sum', t('בתוך הסיכומים', 'In the summaries'), 4],
    ['q', t('שאלות', 'Questions'), 4],
  ];
  let idx = -1;
  return (
    <>
      {sections.map(([k, name, n]) => {
        const all = res[k] as Entry[];
        const list = cap ? all.slice(0, n) : all.slice(0, 150);
        if (!list.length) return null;
        return (
          <div key={k} className="sr-sec">
            <div className="sr-h">
              {name} <small>{all.length}</small>
            </div>
            {list.map(e => {
              idx++;
              const my = idx;
              const tag = <span className="sr-tag">{topicTitle(e.t, lang)}</span>;
              return (
                <button key={k + my} className={'sr-it' + (sel === my ? ' sel' : '')} data-i={my} onMouseDown={ev => ev.preventDefault()} onClick={() => onPick(e)}>
                  <span className="sr-k">{e.k === 'topic' ? '📖' : e.k === 'card' ? '🃏' : e.k === 'q' ? '❓' : '📄'}</span>
                  <span className="sr-m">
                    {e.k === 'topic' && (
                      <>
                        <b dangerouslySetInnerHTML={{ __html: hlite(e.a, res.terms) }} />
                        <small dir="ltr" dangerouslySetInnerHTML={{ __html: hlite(e.b, res.terms) }} />
                      </>
                    )}
                    {e.k === 'card' && (
                      <>
                        <b dir="auto" dangerouslySetInnerHTML={{ __html: hlite(e.a, res.terms) }} />
                        <small dir="auto" dangerouslySetInnerHTML={{ __html: hlite(snippet(e.b, res.terms, 110), res.terms) }} />
                        {tag}
                      </>
                    )}
                    {e.k === 'q' && (
                      <>
                        <span dir="ltr" className="sr-q" dangerouslySetInnerHTML={{ __html: hlite(snippet(e.a, res.terms, 120), res.terms) }} />
                        {tag}
                      </>
                    )}
                    {e.k === 'sum' && (
                      <>
                        <b>
                          {t('בסיכום', 'In summary')}: {topicTitle(e.t, lang)}
                        </b>
                        <small dangerouslySetInnerHTML={{ __html: hlite(snippet(e.a, res.terms, 120), res.terms) }} />
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

const flat = (res: Results | null) => (res ? [...res.topic.slice(0, 5), ...res.card.slice(0, 6), ...res.sum.slice(0, 4), ...res.q.slice(0, 4)] : []);

export function SearchBox({ initial = '', autoFocus }: { initial?: string; autoFocus?: boolean }) {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const [v, setV] = useState(initial);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const res = useMemo(() => search(c, lang, v), [c, lang, v]);
  const items = flat(res);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (e: Entry) => {
    sessionStorage.setItem('hila-last-search', v);
    nav(entryLink(e, res?.terms || []));
  };
  const all = () => nav(`/search?q=${encodeURIComponent(v)}`);

  return (
    <div className="search" ref={box}>
      <span className="search-ic">
        <Icon.search />
      </span>
      <input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        autoFocus={autoFocus}
        value={v}
        placeholder={t('חיפוש נושא, מושג או שאלה… למשל insulin, בופר, pH', 'Search a topic, term or question… e.g. insulin, buffer, pH')}
        aria-label={t('חיפוש', 'Search')}
        onChange={e => {
          setV(e.target.value);
          setOpen(true);
          setSel(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={e => {
          if (e.key === 'Escape') {
            setV('');
            return;
          }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!items.length) return;
            const n = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
            setSel(n);
            box.current?.querySelector(`[data-i="${n}"]`)?.scrollIntoView({ block: 'nearest' });
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (sel > -1 && items[sel]) pick(items[sel]);
            else if (res?.total) all();
          }
        }}
      />
      {open && res && (
        <div className="sug" role="listbox">
          {!res.total ? (
            <div className="sr-none">{t('לא מצאתי כלום. נסי מילה אחרת, בעברית או באנגלית', 'Nothing found. Try another word, in English or Hebrew')}</div>
          ) : (
            <>
              <ResultList res={res} cap onPick={pick} sel={sel} />
              {res.total > items.length && (
                <button className="sr-all" onMouseDown={e => e.preventDefault()} onClick={all}>
                  {t(`לכל ${res.total} התוצאות`, `All ${res.total} results`)}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
