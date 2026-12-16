import { motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { topicSummary, topicTitle, useContent, type Topic } from '../../content';
import { lessonLabel, neighbours } from '../../lib/course';
import { useLang, useT } from '../../lib/i18n';
import { knownCount, mastery, masteryTone } from '../../lib/learning';
import { markIn } from '../../lib/search';
import { progress, ui } from '../../state/stores';
import { Icon } from '../../ui/Art';
import { PageHead, Ring, Tabs } from '../../ui/kit';
import { Rich } from '../../ui/Rich';
import { LabMenu } from '../lab/LabMenu';
import { Quiz } from '../quiz/Quiz';
import { NotFound } from '../shell/NotFound';
import { Flashcards } from './Flashcards';
import './topic.css';

type Tab = 'sum' | 'fc' | 'quiz' | 'lab';
const TABS: Tab[] = ['sum', 'fc', 'quiz', 'lab'];

export function TopicPage() {
  const { id = '', tab: rawTab } = useParams();
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const topic = c.byId.get(id);
  const tab: Tab = TABS.includes(rawTab as Tab) ? (rawTab as Tab) : 'sum';
  const P = progress.use(v => v);

  useEffect(() => {
    if (topic) ui.update(u => void (u.last = { id: topic.id, tab }));
  }, [topic, tab]);

  // the tab content slides in from the side of the tab that was chosen
  const shown = useRef({ tab, x: 0 });
  if (shown.current.tab !== tab) {
    const forward = TABS.indexOf(tab) > TABS.indexOf(shown.current.tab);
    shown.current = { tab, x: (forward ? 1 : -1) * (lang === 'en' ? 1 : -1) * 36 };
  }

  if (!topic) return <NotFound />;
  const hasLab = !!topic.lab && (!!topic.lab.sort?.length || !!topic.lab.order?.length || !!topic.lab.atlas?.length);
  const m = mastery(P, topic);
  const best = P.best[topic.id];
  const { prev, next } = neighbours(c, topic.id);
  const go = (k: Tab) => nav(`/topic/${topic.id}${k === 'sum' ? '' : '/' + k}`, { replace: true });

  return (
    <div className="page read topic-page">
      <PageHead back="/" backLabel={t('לכל הנושאים', 'All topics')} title={topicTitle(topic, lang)} sub={lang === 'en' ? topic.title : topic.en} subEn={lang !== 'en'}>
        <div className="tp-meta">
          <Ring value={m} size={44} tone={masteryTone(m) === 'good' ? 'sage' : masteryTone(m) === 'mid' ? 'honey' : 'rose'} label={`${m}%`} />
          <span>
            <b>{t('שליטה', 'Mastery')}</b>
            <small>
              {t('כרטיסיות', 'Cards')} {knownCount(P, topic)}/{topic.cards.length} · {best != null ? t(`שיא בתרגול ${best}%`, `Best practice ${best}%`) : t(`${topic.quiz.length} שאלות`, `${topic.quiz.length} questions`)}
            </small>
          </span>
          <span className="tp-lesson">{lessonLabel(c, topic.id)}</span>
        </div>
      </PageHead>

      <Tabs
        id="topic"
        value={tab}
        onChange={go}
        items={[
          { key: 'sum', label: t('סיכום', 'Summary') },
          { key: 'fc', label: t('כרטיסיות', 'Flashcards') },
          { key: 'quiz', label: t('תרגול', 'Practice') },
          ...(hasLab ? [{ key: 'lab' as Tab, label: t('משחקים', 'Games') }] : []),
        ]}
      />

      <motion.div key={tab} initial={{ opacity: 0, x: shown.current.x }} animate={{ opacity: 1, x: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 40, mass: 0.7 }}>
        {tab === 'sum' && <Summary topic={topic} />}
        {tab === 'fc' && <Flashcards key={topic.id} topic={topic} />}
        {tab === 'quiz' && <QuizTab topic={topic} />}
        {tab === 'lab' && hasLab && <LabMenu topic={topic} />}
      </motion.div>

      <nav className="tp-nextprev" aria-label={t('נושאים סמוכים', 'Nearby topics')}>
        {prev ? (
          <Link to={`/topic/${prev.id}`} className="tp-np">
            <small>{t('הנושא הקודם', 'Previous topic')}</small>
            <span>{topicTitle(prev, lang)}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/topic/${next.id}`} className="tp-np next">
            <small>{t('הנושא הבא', 'Next topic')}</small>
            <span>{topicTitle(next, lang)}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

function QuizTab({ topic }: { topic: Topic }) {
  const list = useMemo(() => topic.quiz.slice(), [topic]);
  return <Quiz list={list} topicId={topic.id} />;
}

function Summary({ topic }: { topic: Topic }) {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const ref = useRef<HTMLDivElement>(null);
  const forms = c.formulas[topic.id];
  const hl = sp.get('hl');

  useEffect(() => {
    if (hl && ref.current) markIn(ref.current, hl.split(' ').filter(Boolean));
  }, [hl, lang]);

  return (
    <>
      {forms && (
        <section className="fbox">
          <h3>{t('נוסחאות מרכזיות', 'Key formulas')}</h3>
          {forms.map((r, i) => (
            <div key={i}>
              <div className="formula">{r[0]}</div>
              {(lang === 'en' ? r[2] : r[1]) && <div className="fn">{lang === 'en' ? r[2] : r[1]}</div>}
            </div>
          ))}
        </section>
      )}
      <div ref={ref}>
        <Rich key={topic.id + lang} className="panel summary-panel summary" summary html={topicSummary(topic, lang)} />
      </div>
      <div className="btn-row">
        <button className="btn primary" onClick={() => nav(`/topic/${topic.id}/fc`)}>
          <Icon.cards /> {t('לכרטיסיות', 'To flashcards')}
        </button>
        <button className="btn" onClick={() => nav(`/topic/${topic.id}/quiz`)}>
          {t('ישר לתרגול', 'Straight to practice')}
        </button>
      </div>
    </>
  );
}
