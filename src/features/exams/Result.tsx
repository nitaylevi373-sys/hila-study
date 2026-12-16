import { motion } from 'motion/react';
import { useMemo, useState, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { isolatedHtml, textHtml } from '../../lib/bidi';
import { useLang, useT } from '../../lib/i18n';
import { Icon } from '../../ui/Art';
import { LETTERS, PageHead, Tabs } from '../../ui/kit';
import { exName, lastResult, startExam, subjName, topName, XIMG, type Item, type Tally } from './data';
import { Badge } from './Badge';

type Filter = 'wrong' | 'right' | 'all';

export function ExamResult() {
  const R = lastResult();
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const [filter, setFilter] = useState<Filter>(() => (R && R.correct === R.items.length ? 'all' : 'wrong'));
  if (!R) return <Navigate to="/exams" replace />;

  const ex = R.ex;
  const need = Math.max(1, Math.ceil((ex.target / 100) * R.items.length - R.pts - 1e-9));
  const tone = (p: number) => (p >= ex.target ? 'var(--sage)' : p >= ex.target - 15 ? 'var(--honey)' : 'var(--berry)');
  const topics = Object.entries(R.byTopic)
    .map(([c, v]) => ({ c, v, p: v.c / v.n }))
    .sort((a, b) => a.p - b.p);
  const list = R.items.filter(it => filter === 'all' || (filter === 'wrong' ? !it.ok : it.ok));
  const again = () => {
    if (startExam(ex.id)) nav('/exams/run', { replace: true });
  };

  const row = (key: string, label: ReactNode, v: Tally, strong?: boolean) => {
    const p = Math.round((v.c / v.n) * 100);
    return (
      <div className={'xm-trow' + (strong ? ' strong' : '')} key={key}>
        <div className="xm-tlabel">
          {label} <span className="xm-muted">{v.c}/{v.n}</span>
        </div>
        <div className="xm-tbar">
          <i style={{ width: `${p}%`, background: tone(p) }} />
        </div>
        <div className="xm-pct">{p}%</div>
      </div>
    );
  };

  return (
    <div className="page read xm-result">
      <PageHead back="/exams" backLabel={t('לכל המבחנים', 'All exams')} title={exName(ex, ex.id, lang)} sub={t('התוצאה', 'Your result')} />

      <motion.section className={'xm-verdict ' + (R.pass ? 'pass' : 'fail')} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
        <div className="xm-verdict-top">
          <Badge ex={ex} />
          <div className="xm-big" dir="ltr">
            {R.pct}%
          </div>
        </div>
        <h2>{R.pass ? t('עברת! 🎉', 'You passed! 🎉') : t('עוד לא עברת', 'Not passed yet')}</h2>
        <p className="xm-muted">
          {exName(ex, ex.id, lang)} · {t('ציון מעבר', 'pass mark')} {ex.target}%
        </p>
        <p>
          {R.pass
            ? t('ציון שנותן סיכוי טוב במבחן האמיתי.', 'A score that gives a good chance in the real exam.')
            : t(
                `חסרו בערך ${need} תשובות נכונות. עברי על הטעויות למטה ונסי שוב – יהיו שאלות אחרות.`,
                `About ${need} more correct answers were needed. Go over the mistakes below and try again – the questions will change.`,
              )}
        </p>
      </motion.section>

      <div className="xm-stats">
        <div>
          <b dir="ltr">
            {R.correct}/{R.items.length}
          </b>
          <span>{t('נכונות', 'correct')}</span>
        </div>
        <div>
          <b>{R.wrong}</b>
          <span>{t('שגויות', 'wrong')}</span>
        </div>
        <div>
          <b>{R.blank}</b>
          <span>{t('בלי תשובה', 'blank')}</span>
        </div>
        <div>
          <b>{Math.round(R.pts * 100) / 100}</b>
          <span>
            {t('נקודות', 'points')}
            {ex.neg ? <span dir="ltr"> (−{ex.neg})</span> : null}
          </span>
        </div>
      </div>

      <h2 className="section-title">{t('לפי מקצוע ונושא', 'By subject and topic')}</h2>
      <div className="panel">
        {Object.entries(R.bySubj).map(([s, v]) => row('s:' + s, <b>{subjName(s, lang)}</b>, v, true))}
        <div className="xm-gap" />
        {topics.map(x => row('t:' + x.c, topName(x.c, lang), x.v))}
      </div>

      <h2 className="section-title">{t('מעבר על השאלות', 'Review the questions')}</h2>
      <Tabs
        id="xm-review"
        value={filter}
        onChange={setFilter}
        items={[
          { key: 'wrong', label: <>{t('טעויות וריקות', 'Wrong & blank')} <small className="xm-n">{R.wrong + R.blank}</small></> },
          { key: 'right', label: <>{t('נכונות', 'Correct')} <small className="xm-n">{R.correct}</small></> },
          { key: 'all', label: <>{t('הכל', 'All')} <small className="xm-n">{R.items.length}</small></> },
        ]}
      />
      <div className="xm-review">{list.length ? list.map(it => <ReviewItem key={it.i} it={it} />) : <div className="panel xm-muted">{t('אין כאן שאלות.', 'Nothing here.')}</div>}</div>

      <div className="btn-row xm-end">
        <button className="btn primary" onClick={again}>
          {t('שוב, עם שאלות אחרות', 'Again, with other questions')}
        </button>
        <button className="btn" onClick={() => nav('/exams')}>
          {t('לכל המבחנים', 'All exams')}
        </button>
      </div>
    </div>
  );
}

/** the bank's explanations are written in Hebrew only (English words inside kept in order) */
function HebrewExplanation({ text }: { text: string }) {
  const html = useMemo(() => isolatedHtml(textHtml(text)), [text]);
  return <div className="xm-ex" dir="rtl" lang="he" dangerouslySetInnerHTML={{ __html: html }} />;
}

function ReviewItem({ it }: { it: Item }) {
  const t = useT();
  const lang = useLang();
  const { q, qi } = it;
  const status = it.ok ? (
    <span className="xm-st c">{t('נכון', 'Correct')}</span>
  ) : it.blank ? (
    <span className="xm-st b">{t('בלי תשובה', 'Blank')}</span>
  ) : (
    <span className="xm-st w">{t('טעות', 'Wrong')}</span>
  );
  return (
    <article className="xm-item">
      <div className="xm-qhead">
        <span>
          {t('שאלה', 'Question')} {it.i + 1} · {topName(q.code, lang)}
        </span>
        {status}
      </div>
      <p className="xm-q small" dir="ltr">
        {q.q}
      </p>
      {q.img && XIMG[q.img] && <div className="xm-img" dangerouslySetInnerHTML={{ __html: XIMG[q.img] }} />}
      <div className="xm-ros" dir="ltr">
        {qi.perm.map((oi, k) => {
          const right = oi === q.a,
            mine = oi === it.chosen;
          return (
            <div key={k} className={'xm-ro' + (right ? ' r' : mine ? ' w' : '')}>
              <b>{LETTERS[k]}.</b>
              <span className="xm-otext">{q.o[oi]}</span>
              {right ? (
                <span className="xm-ic" aria-label={t('התשובה הנכונה', 'right answer')}>
                  <Icon.check />
                </span>
              ) : mine ? (
                <span className="xm-ic" aria-label={t('התשובה שלך', 'your answer')}>
                  <Icon.x />
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      <HebrewExplanation text={q.e} />
    </article>
  );
}
