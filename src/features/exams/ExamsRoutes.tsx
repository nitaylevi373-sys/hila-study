import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import { useLang, useT } from '../../lib/i18n';
import { exams } from '../../state/stores';
import { ConfirmButton, PageHead } from '../../ui/kit';
import { Icon } from '../../ui/Art';
import { Rich } from '../../ui/Rich';
import { BANK, countAnswered, countQ, exName, startExam, totMin, totQ, useCur, XEX, xEx } from './data';
import { ExamRunPage } from './Run';
import { ExamResult } from './Result';
import { Badge } from './Badge';
import './exams.css';

export function ExamsRoutes() {
  return (
    <Routes>
      <Route index element={<ExamsHome />} />
      <Route path="run" element={<ExamRunPage />} />
      <Route path="result" element={<ExamResult />} />
      <Route path=":id" element={<ExamIntro />} />
      <Route path="*" element={<Navigate to="/exams" replace />} />
    </Routes>
  );
}

/* ---------- home: the exams, the exam in progress and the attempts ---------- */
function ExamsHome() {
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const cur = useCur();
  const history = exams.use(s => s.history);
  const lastOf = (id: string) => {
    for (let k = history.length - 1; k >= 0; k--) if (history[k]?.exam === id) return history[k];
    return null;
  };
  const nB = BANK.filter(q => q.s === 'bio').length,
    nL = BANK.filter(q => q.code.startsWith('L-')).length,
    nC = BANK.length - nB;
  const curEx = cur ? xEx(cur.exam) : undefined;

  return (
    <div className="page read xm-home">
      <PageHead back="/" title={t('מבחני קבלה לרפואה', 'Medical entrance exams')} sub="Entrance exam simulator" subEn />
      <p className="xm-lead">
        {t(
          `בוחרים בית ספר ועושים את המבחן שלו: אותו מבנה, זמן ושיטת ניקוד. בסוף מקבלים ציון, עברת או לא, והסבר לכל שאלה. במאגר ${BANK.length} שאלות (${nB} ביולוגיה, ${nC} כימיה), מהן ${nL} מהמבחן של LSMU מ-2026.`,
          `Pick a school and take its exam: same structure, time and scoring. At the end you get a score, pass or fail, and an explanation for every question. ${BANK.length} questions (${nB} biology, ${nC} chemistry), ${nL} of them from the LSMU 2026 test.`,
        )}
      </p>

      {cur && curEx && (
        <section className="xm-resume">
          <Badge ex={curEx} />
          <div className="xm-resume-txt">
            <b>{t('יש מבחן באמצע:', 'Exam in progress:')}</b> {exName(curEx, cur.exam, lang)}
            <div className="xm-muted">
              {t(`${countAnswered(cur)} מתוך ${countQ(cur)} נענו · הזמן עצר כשיצאת`, `${countAnswered(cur)} of ${countQ(cur)} answered · the clock stopped when you left`)}
            </div>
          </div>
          <div className="xm-resume-btns">
            <button className="btn primary" onClick={() => nav('/exams/run')}>
              {t('להמשיך', 'Continue')}
              <span className="xm-ic xm-dir"><Icon.next /></span>
            </button>
            <ConfirmButton
              className="btn quiet"
              confirm={t('בטוח? לחיצה נוספת תמחק', 'Sure? Click again to delete')}
              onConfirm={() =>
                exams.update(d => {
                  d.cur = null;
                })
              }
            >
              {t('למחוק', 'Delete')}
            </ConfirmButton>
          </div>
        </section>
      )}

      <div className="xm-grid">
        {XEX.map(ex => {
          const l = lastOf(ex.id);
          return (
            <button key={ex.id} className="xm-exam" style={{ ['--school' as string]: ex.color }} onClick={() => nav('/exams/' + ex.id)}>
              <span className="xm-top">
                <Badge ex={ex} />
                <span className="xm-names">
                  <span className="xm-name">{exName(ex, ex.id, lang)}</span>
                  <span className="xm-place">{ex.place[lang]}</span>
                </span>
              </span>
              <span className="xm-meta">
                <span>
                  {totQ(ex)} {t('שאלות', 'questions')}
                </span>
                <span>
                  {totMin(ex)} {t('דק׳', 'min')}
                </span>
                <span>
                  {t('מעבר', 'pass')} {ex.target}%
                </span>
                {ex.neg ? <span>{t('הורדה על טעות', 'minus for mistakes')}</span> : null}
                {ex.back ? null : <span>{t('בלי חזרה', 'no going back')}</span>}
              </span>
              <span className="xm-last">
                {l ? (
                  <>
                    {t('ניסיון אחרון:', 'Last attempt:')}{' '}
                    <b className={l.pass ? 'xm-ok' : 'xm-no'}>
                      {l.pct}% · {l.pass ? t('עבר', 'passed') : t('לא עבר', 'not passed')}
                    </b>
                  </>
                ) : (
                  t('עוד לא ניסית', 'Not tried yet')
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="note xm-src">
        <b>{t('מאיפה השאלות?', 'Where do the questions come from?')}</b>{' '}
        <Rich
          as="span"
          html={t(
            'במבחן של קאונס רוב השאלות לקוחות מהמבחן של LSMU מ-2026, ושאלות שהיו עם תמונה הפכו לשאלות טקסט. שאר השאלות נכתבו במיוחד לפי החומר של המכינה (C 7.1–7.4, C 8.1–8.4, B 3.1–3.5, A 4.3) ולפי הנושאים הכלליים של מבחני הקבלה. ציון המעבר בכל המבחנים הוא 70%.',
            'In the Kaunas exam most questions come from the LSMU 2026 test; questions that had a picture were turned into text. The rest were written for the pre-med course material (C 7.1–7.4, C 8.1–8.4, B 3.1–3.5, A 4.3) and the general entrance-exam topics. The pass mark in every exam is 70%.',
          )}
        />
      </div>

      {history.length > 0 && (
        <>
          <h2 className="section-title">{t('הניסיונות שלי', 'My attempts')}</h2>
          <div className="panel xm-hist">
            {history
              .filter(h => h && typeof h === 'object')
              .slice(-8)
              .reverse()
              .map((h, k) => {
                const pct = Number(h?.pct) || 0;
                return (
                  <div className="xm-trow" key={k}>
                    <div className="xm-tlabel">
                      {exName(xEx(h.exam), h.exam, lang)}
                      <div className="xm-muted">{new Date(h.date).toLocaleDateString(lang === 'en' ? 'en-GB' : 'he-IL')}</div>
                    </div>
                    <div className="xm-tbar">
                      <i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: h.pass ? 'var(--sage)' : 'var(--berry)' }} />
                    </div>
                    <div className="xm-pct">{pct}%</div>
                  </div>
                );
              })}
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- intro: the rules of one exam ---------- */
function ExamIntro() {
  const { id = '' } = useParams();
  const t = useT();
  const lang = useLang();
  const nav = useNavigate();
  const cur = useCur();
  const ex = xEx(id);
  if (!ex) return <Navigate to="/exams" replace />;
  const start = () => {
    if (startExam(ex.id)) nav('/exams/run');
  };
  return (
    <div className="page read">
      <PageHead back="/exams" backLabel={t('לכל המבחנים', 'All exams')} title={exName(ex, ex.id, lang)} sub={ex.place[lang]} />
      <section className="panel xm-intro" style={{ ['--school' as string]: ex.color }}>
        <div className="xm-intro-head">
          <Badge ex={ex} big />
          <div className="xm-facts">
            <div>
              <b>{totQ(ex)}</b>
              <span>{t('שאלות', 'questions')}</span>
            </div>
            <div>
              <b>{totMin(ex)}</b>
              <span>{t('דקות', 'minutes')}</span>
            </div>
            <div>
              <b>{ex.target}%</b>
              <span>{t('ציון מעבר', 'pass mark')}</span>
            </div>
          </div>
        </div>
        <ul className="xm-rules">
          {ex.rules[lang].map((r, k) => (
            <Rich as="li" key={k} html={r} />
          ))}
          <li>
            {t('ציון מעבר:', 'Pass mark:')} <b>{ex.target}%</b>
          </li>
          <li>{t('אפשר לצאת באמצע ולהמשיך אחר כך – הזמן עוצר.', 'You can leave in the middle and continue later; the clock stops.')}</li>
        </ul>
        {cur && <div className="note warn">{t('שימי לב: מבחן חדש ימחק את המבחן שבאמצע.', 'Note: a new exam deletes the one in progress.')}</div>}
        <div className="btn-row">
          <button className="btn primary xm-go" onClick={start}>
            {t('להתחיל את המבחן', 'Start the exam')}
            <span className="xm-ic xm-dir"><Icon.next /></span>
          </button>
        </div>
      </section>
    </div>
  );
}
