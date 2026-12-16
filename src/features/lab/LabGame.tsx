/* One game of a topic: /topic/:id/lab/:kind/:idx */
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { topicTitle, useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { Dog } from '../../ui/Art';
import { PageHead } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import { AtlasPlay } from './AtlasPlay';
import { OrderPlay } from './OrderPlay';
import { SortPlay } from './SortPlay';
import './lab.css';

export function LabGame() {
  const { id = '', kind = '', idx = '' } = useParams();
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const [run, setRun] = useState(0); // "again" starts a fresh game (new shuffle)

  const topic = c.byId.get(id);
  const i = /^\d+$/.test(idx) ? Number(idx) : -1;
  const lab = topic?.lab;
  const sort = kind === 'sort' ? lab?.sort?.[i] : undefined;
  const order = kind === 'order' ? lab?.order?.[i] : undefined;
  const atlas = kind === 'atlas' ? lab?.atlas?.[i] : undefined;
  const diagram = atlas ? c.diagrams[atlas.svg] : undefined;
  const menu = `/topic/${id}/lab`;

  if (!topic || !(sort || order || (atlas && diagram)))
    return (
      <div className="page read">
        <div className="panel empty">
          <Dog name="buddy" className="art" />
          <h3>{t('לא מצאתי את המשחק הזה', 'I couldn’t find this game')}</h3>
          <p className="lab-hint">{t('אולי הקישור ישן. כל המשחקים מחכים בדף הנושא.', 'The link may be old. All the games are waiting on the topic page.')}</p>
          <div className="btn-row">
            <Link className="btn primary" to={topic ? menu : '/'}>
              {topic ? t('לכל המשחקים בנושא', 'All games in this topic') : t('לדף הבית', 'Home')}
            </Link>
          </div>
        </div>
      </div>
    );

  const again = () => {
    setRun(r => r + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const all = () => nav(menu);
  const common = { topicId: topic.id, idx: i, onAgain: again, onAll: all };
  const key = `${kind}:${i}:${run}`;

  return (
    <div className="page lab-page">
      <PageHead title={<Txt text={topicTitle(topic, lang)} />} back={menu} backLabel={t('לכל המשחקים בנושא', 'All games in this topic')} />
      {sort && <SortPlay key={key} set={sort} {...common} />}
      {order && <OrderPlay key={key} set={order} {...common} />}
      {atlas && diagram && <AtlasPlay key={key} atlas={atlas} V={diagram} {...common} />}
    </div>
  );
}
