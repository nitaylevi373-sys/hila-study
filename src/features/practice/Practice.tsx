import { useMemo, useState } from 'react';
import { groupTopics, subjectName, topicTitle, useContent, type Question } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { freshOrder, shuffle } from '../../lib/learning';
import { mix, progress } from '../../state/stores';
import { PageHead } from '../../ui/kit';
import { Quiz } from '../quiz/Quiz';
import './practice.css';

/** the old "mixed exam": by subject/area or by picked topics, all or only mistakes, how many */
export function PracticeSetup() {
  const c = useContent();
  const t = useT();
  const lang = useLang();
  const MXraw = mix.use(v => v);
  const wrong = progress.use(p => p.wrong);
  const [run, setRun] = useState<{ list: Question[]; title: string } | null>(null);

  // the same repairs the old app made on load
  const MX = useMemo(() => {
    const m = { ...MXraw, topics: MXraw.topics.filter(id => c.byId.has(id)) };
    if (String(m.sub).startsWith('g:') && !c.subjects.some(s => 'g:' + s.id === m.sub)) m.sub = 'all';
    return m;
  }, [MXraw, c]);

  const base = useMemo(() => {
    if (MX.mode === 'pick') return c.examQ.filter(q => MX.topics.includes(q.topicId));
    if (String(MX.sub).startsWith('g:')) return c.examQ.filter(q => c.byId.get(q.topicId)!.group === MX.sub.slice(2));
    return c.examQ.filter(q => MX.sub === 'all' || c.byId.get(q.topicId)!.subject === MX.sub);
  }, [c, MX]);
  const pool = MX.only === 'wrong' ? base.filter(q => wrong[q.id]) : base;
  const wrongN = base.filter(q => wrong[q.id]).length;
  const n = Math.min(MX.n, pool.length);
  const set = (k: string, v: unknown) => mix.update(d => {
    (d as Record<string, unknown>)[k] = v;
    if (k === 'n') d.free = false;
  });
  const cnt = (f: (q: Question) => boolean) => c.examQ.filter(f).length;
  const chip = (on: boolean, label: React.ReactNode, onClick: () => void, key?: string) => (
    <button key={key} className={'chip' + (on ? ' on' : '')} onClick={onClick} aria-pressed={on}>
      {label}
    </button>
  );

  const start = () => {
    const list = shuffle(pool).slice(0, MX.n).map(freshOrder);
    if (!list.length) return;
    const grp = String(MX.sub).startsWith('g:') && c.subjects.find(s => 'g:' + s.id === MX.sub);
    const title =
      MX.mode === 'pick'
        ? MX.topics.length === 1
          ? topicTitle(c.byId.get(MX.topics[0])!, lang)
          : t(`מבחן על ${MX.topics.length} נושאים`, `Exam on ${MX.topics.length} topics`)
        : grp
          ? t('מבחן: ', 'Exam: ') + (lang === 'en' ? grp.en : grp.he)
          : MX.sub === 'bio'
            ? t('מבחן בביולוגיה', 'Biology exam')
            : MX.sub === 'chem'
              ? t('מבחן בכימיה', 'Chemistry exam')
              : t('מבחן מעורב', 'Mixed exam');
    setRun({ list, title });
  };

  if (run)
    return (
      <div className="page read">
        <PageHead back={() => setRun(null)} backLabel={t('חזרה לבחירה', 'Back to setup')} title={run.title} sub={t(`מבחן תרגול · ${run.list.length} שאלות`, `Practice exam · ${run.list.length} questions`)} />
        <Quiz list={run.list} showTag />
      </div>
    );

  const examTopics = c.topics.filter(x => x.exam.length).length;
  return (
    <div className="page read">
      <PageHead back="/" title={t('מבחן מעורב או לפי נושאים', 'Mixed or topic-based exam')} sub={t('בוחרים מה לתרגל: מקצוע, תחום או נושאים מסוימים', 'Choose what to practice: a subject, an area or specific topics')} />
      <section className="panel mx">
        <span className="label">{t('מאיפה השאלות?', 'Where should the questions come from?')}</span>
        <div className="chips">
          {chip(MX.mode === 'sub', t('לפי מקצוע או תחום', 'By subject or area'), () => set('mode', 'sub'))}
          {chip(MX.mode === 'pick', t('אני בוחרת נושאים', 'I’ll pick topics'), () => set('mode', 'pick'))}
        </div>

        {MX.mode === 'pick' ? (
          <>
            <p className="muted small">{t('סמני את הנושאים שיהיו במבחן שלך, או את מה שצריך בו חיזוק. הבחירה נשמרת לפעם הבאה.', 'Select the topics on your exam, or the ones you need to strengthen. Your choice is saved for next time.')}</p>
            <div className="mx-pick">
              {c.subjects.map(sub => {
                const ts = groupTopics(c, sub.id);
                if (!ts.length) return null;
                const all = ts.every(x => MX.topics.includes(x.id));
                return (
                  <div key={sub.id} className="mx-grp">
                    <div className="mx-gh">
                      <b>{lang === 'en' ? sub.en : sub.he}</b>
                      <button
                        className="btn small quiet"
                        onClick={() =>
                          mix.update(d => {
                            const ids = ts.map(x => x.id);
                            d.topics = all ? d.topics.filter(id => !ids.includes(id)) : [...new Set([...d.topics, ...ids])];
                          })
                        }
                      >
                        {all ? t('לבטל את כולם', 'Clear all') : t('לבחור את כולם', 'Select all')}
                      </button>
                    </div>
                    <div className="chips">
                      {ts.map(x =>
                        chip(
                          MX.topics.includes(x.id),
                          <>
                            {MX.topics.includes(x.id) ? '✓ ' : ''}
                            {topicTitle(x, lang)}
                          </>,
                          () =>
                            mix.update(d => {
                              const i = d.topics.indexOf(x.id);
                              if (i > -1) d.topics.splice(i, 1);
                              else d.topics.push(x.id);
                            }),
                          x.id,
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
              {MX.topics.length > 0 && (
                <button className="btn small quiet" onClick={() => mix.update(d => void (d.topics = []))}>
                  {t('לנקות את הבחירה', 'Clear selection')}
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="chips">
              {chip(MX.sub === 'all', <>{t('כל החומר', 'Everything')} <small>{c.examQ.length}</small></>, () => set('sub', 'all'))}
              {chip(MX.sub === 'bio', <>{t('ביולוגיה', 'Biology')} <small>{cnt(q => c.byId.get(q.topicId)!.subject === 'bio')}</small></>, () => set('sub', 'bio'))}
              {chip(MX.sub === 'chem', <>{t('כימיה', 'Chemistry')} <small>{cnt(q => c.byId.get(q.topicId)!.subject === 'chem')}</small></>, () => set('sub', 'chem'))}
            </div>
            <p className="muted small">{t('או תחום אחד:', 'Or one area:')}</p>
            <div className="chips">
              {c.subjects
                .filter(s => c.topics.some(x => x.group === s.id))
                .map(s =>
                  chip(
                    MX.sub === 'g:' + s.id,
                    <>
                      {s.id === 'chem' ? t('כימיה כללית', 'General chemistry') : subjectName(c, s.id, lang)} <small>{cnt(q => c.byId.get(q.topicId)!.group === s.id)}</small>
                    </>,
                    () => set('sub', 'g:' + s.id),
                    s.id,
                  ),
                )}
            </div>
          </>
        )}

        <span className="label">{t('אילו שאלות?', 'Which questions?')}</span>
        <div className="chips">
          {chip(MX.only === 'all', t('כל השאלות', 'All questions'), () => set('only', 'all'))}
          {chip(MX.only === 'wrong', t(`רק שטעיתי בהן (${wrongN})`, `Only ones I got wrong (${wrongN})`), () => set('only', 'wrong'))}
        </div>
        <span className="label">{t('כמה שאלות?', 'How many questions?')}</span>
        <div className="chips">
          {[10, 20, 40].map(v => chip(!MX.free && MX.n === v, String(v), () => set('n', v), String(v)))}
          {chip(!MX.free && MX.n === 999, t('הכל', 'All'), () => set('n', 999))}
          {chip(!!MX.free, t('בחירה חופשית', 'Custom'), () => set('free', true))}
        </div>
        {MX.free && (
          <label className="mx-free">
            <span>{t('כמה שאלות?', 'How many questions?')}</span>
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={c.examQ.length}
              defaultValue={MX.n === 999 ? '' : MX.n}
              placeholder={t('למשל 25', 'e.g. 25')}
              autoFocus
              onChange={e => {
                const v = Math.floor(Number(e.target.value));
                if (v > 0) mix.update(d => void (d.n = v));
              }}
              onKeyDown={e => e.key === 'Enter' && start()}
            />
          </label>
        )}
        <p className="mx-info">
          {pool.length
            ? t(`${n} שאלות מתוך ${pool.length} זמינות`, `${n} of ${pool.length} available questions`) + (MX.n > pool.length && MX.n !== 999 ? t(' (ביקשת יותר, אז ייכנסו כולן)', ' (you asked for more, so all are included)') : '')
            : MX.mode === 'pick' && !MX.topics.length
              ? t('עוד לא נבחרו נושאים', 'No topics selected yet')
              : t('אין שאלות שמתאימות לבחירה הזאת', 'No questions match this selection')}
        </p>
        <p className="mx-info muted small">
          {t(`ב-${examTopics} נושאים יש מאגר שאלות נפרד למבחנים, שלא מופיעות בתרגול. בשאר הנושאים המבחן משתמש בשאלות התרגול, וסדר התשובות מתערבב בכל פעם.`, `${examTopics} topics have a separate exam question bank that does not appear in practice. Other topics use the practice questions, with the answer order mixed every time.`)}
        </p>
        <div className="btn-row">
          <button className="btn primary" disabled={!pool.length} onClick={start}>
            {t('להתחיל', 'Start')}
          </button>
        </div>
      </section>
    </div>
  );
}
