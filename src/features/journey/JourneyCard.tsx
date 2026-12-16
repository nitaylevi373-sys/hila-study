/* The "My journey" card on the home page (the old jCard). */
import { useNavigate } from 'react-router';
import { useT } from '../../lib/i18n';
import { useJourney } from './actions';
import { DayBlock, JDog, StatsChips } from './parts';
import { basket, curDay, FIRST, fmt, LAST, nextExam, wearSvg } from './rules';
import './journey.css';

export function JourneyCard() {
  const t = useT();
  const nav = useNavigate();
  const { c, pts, lvl, lvlNow, st, earned } = useJourney();
  const today = c.today;
  const ex = nextExam(today);
  const bask = basket(c).length;
  let head = '';
  if (today > LAST) head = t('המסע הושלם! 🎀 איזו דרך עשית', 'Journey complete! 🎀 What a road you’ve travelled');
  else if (today < FIRST) head = t(`המסע מתחיל ב-${fmt(FIRST)}`, `The journey starts on ${fmt(FIRST)}`);
  else if (ex) head = ex.n === 0 ? t('היום המבחן! בהצלחה 🍀', 'Exam today! Good luck 🍀') : t(`עוד ${ex.n} ימים למבחן ב-${fmt(ex.d)}`, `${ex.n} days to the exam on ${fmt(ex.d)}`);

  return (
    <section className="j-card j-scope" aria-labelledby="j-card-title">
      <div className="j-card-top">
        <div>
          <h2 className="j-title" id="j-card-title">
            🗺️ {t('המסע שלי', 'My journey')}
          </h2>
          {head && <p className="j-sub">{head}</p>}
        </div>
        <JDog name="leni" wear={wearSvg(c.p, 'leni', earned, lvlNow)} className="j-mini" />
      </div>
      <StatsChips pts={pts} lvl={lvl} s={st.s} />
      <div className="j-card-day">
        <DayBlock c={c} d={curDay(today)} compact />
      </div>
      {bask > 0 && (
        <button className="j-basket" onClick={() => nav('/journey')}>
          🧺 {t(`${bask} שיעורים מחכים בסל ההשלמה. בלי לחץ, משלימים ביום קל`, `${bask} lessons waiting in the catch-up basket. No stress, catch up on a light day`)}
        </button>
      )}
      <button className="btn primary block j-open" onClick={() => nav('/journey')}>
        {t('למפת המסע, לתגים ולשוברים ←', 'Journey map, badges and vouchers →')}
      </button>
    </section>
  );
}
