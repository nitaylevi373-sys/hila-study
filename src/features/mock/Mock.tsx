import { useCallback, useMemo, useState } from 'react';
import { topicTitle, useContent, type Question } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { freshOrder, PASS, shuffle, weakTopics } from '../../lib/learning';
import { mockHistory, progress } from '../../state/stores';
import { Modal, PageHead } from '../../ui/kit';
import { Quiz, type QuizResult } from '../quiz/Quiz';

const SECQ = 72; // seconds per question

/** timed mock exam: weak topics, everything, or one group */
export function Mock() {
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const P = progress.use(v => v);
  const hist = mockHistory.use(v => v.h);
  const weak = useMemo(() => weakTopics(c, P, 6), [c, P]);
  const [scope, setScope] = useState<'weak' | 'all' | 'group'>(() => (weakTopics(c, progress.get(), 6).length ? 'weak' : 'all'));
  const [n, setN] = useState(40);
  const [g, setG] = useState(c.subjects[0].id);
  const [run, setRun] = useState<{ list: Question[]; scope: string } | null>(null);
  const [leaving, setLeaving] = useState(false);

  const sc = scope === 'weak' && !weak.length ? 'all' : scope;
  const pool = useMemo(() => {
    const ts = sc === 'weak' ? weak : sc === 'group' ? c.topics.filter(x => x.group === g) : c.topics;
    const set = new Set(ts.map(x => x.id));
    return c.examQ.filter(q => set.has(q.topicId));
  }, [c, sc, weak, g]);
  const count = Math.min(n, pool.length);
  const mins = Math.round((count * SECQ) / 60);

  const onFinish = useCallback(
    (r: QuizResult) => {
      if (!run) return;
      mockHistory.update(d => {
        d.h.unshift({ d: Date.now(), p: r.pct, n: r.total, s: run.scope, t: r.seconds });
        d.h = d.h.slice(0, 12);
      });
    },
    [run],
  );

  if (run)
    return (
      <div className="page read">
        <PageHead back={() => setLeaving(true)} backLabel={t('יציאה מהמבחן', 'Leave exam')} title={t('מבחן מדומה', 'Mock exam')} sub={t(`${run.list.length} שאלות`, `${run.list.length} questions`)} />
        <Quiz list={run.list} showTag limit={run.list.length * SECQ} onFinish={onFinish} />
        <Modal open={leaving} onClose={() => setLeaving(false)}>
          <h3>{t('לעזוב את המבחן?', 'Leave the exam?')}</h3>
          <p className="muted">{t('ההתקדמות בו לא תישמר.', 'Its progress will not be saved.')}</p>
          <div className="btn-row">
            <button
              className="btn bad"
              onClick={() => {
                setLeaving(false);
                setRun(null);
              }}
            >
              {t('לעזוב', 'Leave')}
            </button>
            <button className="btn" onClick={() => setLeaving(false)}>
              {t('להמשיך במבחן', 'Keep going')}
            </button>
          </div>
        </Modal>
      </div>
    );

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button key={label} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={onClick}>
      {label}
    </button>
  );
  return (
    <div className="page read">
      <PageHead back="/" title={t('מבחן מדומה עם טיימר', 'Timed mock exam')} sub={t('כמו מבחן אמיתי: זמן קצוב, ציון ורשימת טעויות', 'Like a real test: a time limit, a score and a list of mistakes')} />
      <section className="panel">
        <span className="label">{t('מאיפה השאלות?', 'Where do the questions come from?')}</span>
        <div className="chips">
          {weak.length > 0 && chip(sc === 'weak', t('הנושאים החלשים שלי', 'My weak topics'), () => setScope('weak'))}
          {chip(sc === 'all', t('כל החומר', 'All material'), () => setScope('all'))}
          {chip(sc === 'group', t('קבוצת נושאים', 'A topic group'), () => setScope('group'))}
        </div>
        {sc === 'group' && (
          <select className="input" style={{ marginBottom: 14 }} value={g} onChange={e => setG(e.target.value)}>
            {c.subjects.map(s => (
              <option key={s.id} value={s.id}>
                {lang === 'en' ? s.en : s.he}
              </option>
            ))}
          </select>
        )}
        {sc === 'weak' && <p className="muted small" style={{ marginBottom: 14 }}>{t('נבחרים עד 6 נושאים שהתחלת ושליטתך בהם מתחת ל-70%: ', 'Up to 6 topics you started with mastery under 70%: ') + weak.map(x => topicTitle(x, lang)).join(', ')}</p>}
        <span className="label">{t('כמה שאלות?', 'How many questions?')}</span>
        <div className="chips">{[20, 40, 60].map(v => chip(n === v, String(v), () => setN(v)))}</div>
        <p>{t(`יהיו ${count} שאלות, והזמן ${mins} דקות (בערך דקה ורבע לשאלה). בסוף יש ציון ורשימת טעויות. רף המעבר 70%.`, `${count} questions in ${mins} minutes (about 72 seconds each). You get a score and a list of mistakes at the end. The pass mark is 70%.`)}</p>
        <div className="btn-row">
          <button className="btn primary" disabled={!count} onClick={() => setRun({ list: shuffle(pool).slice(0, n).map(freshOrder), scope: sc })}>
            {t('מתחילות', 'Start')}
          </button>
        </div>
      </section>
      {hist.length > 0 && (
        <section className="panel">
          <h3>{t('המבחנים האחרונים', 'Recent mock exams')}</h3>
          {hist.slice(0, 8).map((r, i) => (
            <div key={i} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderTop: i ? '1px solid var(--rule)' : 0 }}>
              <span>
                {new Date(r.d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL')} · {r.n} {t('שאלות', 'questions')}
              </span>
              <b style={{ color: r.p >= PASS ? 'var(--sage)' : 'var(--berry)' }}>{r.p}%</b>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
