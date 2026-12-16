/* The "Games" tab of a topic: its diagrams, sorting games and sequences. */
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Topic } from '../../content';
import { useT } from '../../lib/i18n';
import { games } from '../../state/stores';
import { Dog } from '../../ui/Art';
import { LT, bestKey, type Kind } from './common';
import './lab.css';

const G = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
/** small line icons of the three kinds of games */
export const KindIcon: Record<Kind, () => ReactNode> = {
  atlas: () => (
    <G>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" />
      <circle cx="12" cy="10" r="2.3" />
    </G>
  ),
  sort: () => (
    <G>
      <rect x="3.5" y="12" width="7" height="8" rx="1.5" />
      <rect x="13.5" y="12" width="7" height="8" rx="1.5" />
      <path d="M12 3v5M9.5 5.5 12 8l2.5-2.5" />
    </G>
  ),
  order: () => (
    <G>
      <circle cx="6" cy="6" r="2.2" />
      <circle cx="6" cy="18" r="2.2" />
      <path d="M6 8.2v7.6M11 6h9M11 12h6M11 18h9" />
    </G>
  ),
};

export function LabMenu({ topic }: { topic: Topic }) {
  const t = useT();
  const nav = useNavigate();
  const best = games.use(g => g.best);
  const L = topic.lab;

  const sections: { kind: Kind; head: string; sub: string; name: string; items: { t: string }[] }[] = [];
  if (L?.atlas?.length) sections.push({ kind: 'atlas', head: t('איפה זה?', 'Where is it?'), sub: t('לוחצים על החלק הנכון בשרטוט', 'tap the right part of the diagram'), name: t('שרטוט', 'Diagram'), items: L.atlas });
  if (L?.sort?.length) sections.push({ kind: 'sort', head: t('מיון', 'Sorting'), sub: t('שולחים כל פריט לקבוצה הנכונה', 'send each item to the right group'), name: t('מיון', 'Sorting'), items: L.sort });
  if (L?.order?.length) sections.push({ kind: 'order', head: t('מה הסדר?', 'What’s the order?'), sub: t('לוחצים על השלבים לפי הסדר', 'tap the steps in order'), name: t('סדר', 'Order'), items: L.order });

  if (!sections.length)
    return (
      <div className="empty">
        <Dog name="leni" className="art" />
        <h3>{t('אין עדיין משחקים בנושא הזה', 'No games for this topic yet')}</h3>
      </div>
    );

  return (
    <div className="lab-menu">
      {sections.map(s => {
        const Ic = KindIcon[s.kind];
        return (
          <section key={s.kind} className="lab-sec">
            <h3 className="lab-sec-h">
              {s.head}
              <small>{s.sub}</small>
            </h3>
            <div className="lab-grid">
              {s.items.map((g, i) => {
                const b = best[bestKey(topic.id, s.kind, i)];
                return (
                  <button key={i} className="lab-card" onClick={() => nav(`/topic/${topic.id}/lab/${s.kind}/${i}`)}>
                    <span className={'lab-ic ' + s.kind}>
                      <Ic />
                    </span>
                    <span className="lab-card-k">{s.name}</span>
                    <LT className="lab-card-t" s={g.t} />
                    <span className={'lab-card-b' + (b != null ? ' has' : '')}>
                      {b == null ? t('עוד לא שיחקת', 'Not played yet') : t(`שיא: ${b}%`, `Best: ${b}%`)}
                      {b != null && (
                        <span className="lab-card-bar" aria-hidden="true">
                          <i style={{ width: `${b}%` }} />
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
