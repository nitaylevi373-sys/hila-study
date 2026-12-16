import { useState } from 'react';
import { useContent } from '../../content';
import { useT } from '../../lib/i18n';
import { shuffle, wrongIds } from '../../lib/learning';
import { progress } from '../../state/stores';
import { Lily } from '../../ui/Art';
import { PageHead } from '../../ui/kit';
import { Quiz } from '../quiz/Quiz';

/** every open mistake; a question leaves the list once answered correctly */
export function Mistakes() {
  const c = useContent();
  const t = useT();
  // the list is taken once when the page opens, so answering doesn't reshuffle it
  const [list] = useState(() => {
    const ids = new Set(wrongIds(c, progress.get()));
    return shuffle(c.allQ.filter(q => ids.has(q.id)));
  });
  return (
    <div className="page read">
      <PageHead back="/" title={t('תרגול הטעויות שלי', 'Practice my mistakes')} sub={list.length ? t(`${list.length} שאלות שטעיתי בהן`, `${list.length} questions I got wrong`) : undefined} />
      {list.length ? (
        <Quiz list={list} showTag />
      ) : (
        <section className="panel empty">
          <Lily className="art" />
          <h3>{t('אין טעויות פתוחות', 'No open mistakes')}</h3>
          <p className="muted">{t('שאלה שתטעי בה תופיע כאן, ותצא מהרשימה ברגע שתעני עליה נכון.', 'A question you get wrong appears here, and leaves the list once you answer it correctly.')}</p>
        </section>
      )}
    </div>
  );
}
