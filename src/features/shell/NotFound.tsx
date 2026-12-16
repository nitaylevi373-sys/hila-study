import { Link } from 'react-router';
import { useT } from '../../lib/i18n';
import { Dog } from '../../ui/Art';

export function NotFound() {
  const t = useT();
  return (
    <div className="page read">
      <section className="panel empty">
        <Dog name="buddy" className="art" />
        <h3>{t('הדף הזה לא נמצא', 'This page doesn’t exist')}</h3>
        <p className="muted">{t('אולי הקישור ישן. כל החומר מחכה בדף הבית.', 'Maybe the link is old. All the material is on the home page.')}</p>
        <div className="btn-row">
          <Link className="btn primary" to="/">
            {t('לדף הבית', 'Home')}
          </Link>
        </div>
      </section>
    </div>
  );
}
