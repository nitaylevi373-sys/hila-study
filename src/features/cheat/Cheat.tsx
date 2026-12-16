import { useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { PageHead } from '../../ui/kit';
import { Rich } from '../../ui/Rich';

export function Cheat() {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  return (
    <div className="page read">
      <PageHead back="/" title={t('דף נוסחאות ומספרים', 'Formulas & numbers sheet')} sub={t('כל מה שצריך לזכור בעל פה, בדף אחד', 'Everything to know by heart, on one page')} />
      <Rich key={lang} className="panel summary-panel summary" summary html={lang === 'en' ? c.cheatSheet.en : c.cheatSheet.he} />
    </div>
  );
}
