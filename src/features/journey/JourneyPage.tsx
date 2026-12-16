/* "המסע שלי" – the study plan as a game (the old journey() page). */
import { motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Dog, Flower } from '../../ui/Art';
import { Bar, ConfirmButton } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import { useLang, useT } from '../../lib/i18n';
import { plan } from '../../state/stores';
import { redeem, setPreGroup, togglePre, useJourney, wear } from './actions';
import { DayBlock, JDog, Row } from './parts';
import {
  badgeById, BADGES, basket, BY_DAY, curDay, dayStat, DOG_NAMES, DOGS, FIRST, FLOWERS, fits, fmt, GARDEN_MAX, GARDEN_STEP, itemOpen, JPLAN, LAST,
  LESSONS, LEVELS, nextExam, pct, plantCount, plantKind, PRE_GROUPS, PTS, R1, R2, SUBJ, toDate, VOUCHERS, WARDROBE, wearSvg, weekday,
  weekdayShort, type Branch, type Ctx, type DogName,
} from './rules';
import './journey.css';

type J = ReturnType<typeof useJourney>;

export function JourneyPage() {
  const t = useT();
  const j = useJourney();
  const { c } = j;
  const [params] = useSearchParams();
  const q = params.get('d');
  const [sel, setSel] = useState(() => (q && BY_DAY[q] ? q : curDay(c.today)));
  const dayRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (q && BY_DAY[q]) setSel(q);
  }, [q]);

  const pick = (d: string, scroll = true) => {
    setSel(d);
    if (scroll) dayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const bask = basket(c);
  const i = JPLAN.findIndex(p => p.d === sel);
  const prev = JPLAN[i - 1], next = JPLAN[i + 1];

  return (
    <div className="page j-page j-scope">
      <Hero j={j} />
      <Dogs j={j} />

      <h2 className="section-title">{t('המשימות ליום', 'Tasks for the day')}</h2>
      <div className="panel j-daycard" ref={dayRef}>
        <div className="j-nav">
          <button className="btn small" disabled={!prev} onClick={() => prev && pick(prev.d, false)}>
            {t('→ יום קודם', '← Previous')}
          </button>
          <button className="btn small" onClick={() => pick(curDay(c.today), false)}>
            {t('היום', 'Today')}
          </button>
          <button className="btn small" disabled={!next} onClick={() => next && pick(next.d, false)}>
            {t('יום הבא ←', 'Next →')}
          </button>
        </div>
        <DayBlock c={c} d={sel} />
      </div>

      <h2 className="section-title">✅ {t('מה כבר למדתי?', 'What do I already know?')}</h2>
      <div className="panel">
        <p className="j-note">
          {t(
            'סמני נושאים שכבר למדת. הם יסומנו כבוצעו בפעם הראשונה שהם מופיעים בתוכנית, והחזרות בסבבים 2 ו-3 נשארות. אפשר לבטל בכל רגע.',
            'Mark lessons you have already studied. They count as done the first time they appear in the plan; the repeat rounds stay. You can undo any time.',
          )}
        </p>
        <PreBlock c={c} />
      </div>

      {bask.length > 0 && (
        <>
          <h2 className="section-title">🧺 {t('סל ההשלמה', 'Catch-up basket')}</h2>
          <div className="panel">
            <p className="j-note">
              {t(
                'מה שעוד לא סומן מימים שעברו. בלי לחץ: משלימים ביום קל, וכל שיעור שמסומן כאן נותן את אותם פרחים.',
                'Unchecked items from past days. No stress: catch up on a light day, every lesson here earns the same flowers.',
              )}
            </p>
            <div className="j-list">
              {bask.map(x => (
                <Row key={x.id} c={c} x={x} showDate />
              ))}
            </div>
          </div>
        </>
      )}

      <h2 className="section-title">{t('מפת המסע', 'Journey map')}</h2>
      <JourneyMap j={j} sel={sel} onPick={d => pick(d)} />

      <h2 className="section-title">{t('הגינה של הילה', 'Hila’s garden')} 🌷</h2>
      <Garden pts={j.pts} />

      <h2 className="section-title">{t('ארון הבגדים של הכלבים', 'The dogs’ wardrobe')} 👗</h2>
      <Wardrobe j={j} />

      <h2 className="section-title">{t('ההתקדמות שלי', 'My progress')}</h2>
      <Progress c={c} />

      <h2 className="section-title">{t('שוברי מתנה', 'Gift vouchers')} 💝</h2>
      <Vouchers j={j} />

      <h2 className="section-title">{t('תגים', 'Badges')}</h2>
      <div className="j-badges">
        {BADGES.map(b => {
          const on = j.earned.has(b.id);
          return (
            <div key={b.id} className={'j-badge' + (on ? ' on' : '')}>
              <span aria-hidden="true">{b.e}</span>
              <small>{t(b.h, b.en)}</small>
              <span className="sr-only">{on ? t('הושג', 'earned') : t('עוד לא', 'not yet')}</span>
            </div>
          );
        })}
      </div>

      <div className="panel j-how">
        <b>{t('איך צוברים פרחים?', 'How do I earn flowers?')}</b>
        <ul>
          <li>{t(`שיעור שסימנת: +${PTS.lesson}`, `A lesson you checked: +${PTS.lesson}`)}</li>
          <li>{t('כל 25 פרחים מצמיחים פרח בגינה: טוליפ, פיוני, לילי או הידרנגאה 🌷', 'Every 25 flowers grows one in the garden: tulip, peony, lily or hydrangea 🌷')}</li>
          <li>{t(`יום שלם שהושלם: +${PTS.day} בונוס`, `A whole day completed: +${PTS.day} bonus`)}</li>
          <li>{t(`⭐ 70% ומעלה בתרגול של אותו נושא באפליקציה: +${PTS.quiz}`, `⭐ 70%+ in that topic’s practice in the app: +${PTS.quiz}`)}</li>
          <li>{t(`יום קל, חזרה או מבחן דמה: +${PTS.task} · מבחן: +${PTS.exam}`, `Light day, review or mock exam: +${PTS.task} · exam: +${PTS.exam}`)}</li>
          <li>{t('הרצף סלחני: יום שמפספסים פעם בשבוע נשמר עם הג׳וקר 🃏', 'The streak is forgiving: one missed day a week is saved by the joker 🃏')}</li>
        </ul>
      </div>
    </div>
  );
}

/* ---------- hero: countdown, flowers, streak, joker, level ---------- */
function Hero({ j }: { j: J }) {
  const t = useT();
  const { pts, lvl, st, c } = j;
  const ex = nextExam(c.today);
  const curL = LEVELS[lvl], nextL = LEVELS[lvl + 1];
  const lvPct = nextL ? Math.round((100 * (pts - curL[0])) / (nextL[0] - curL[0])) : 100;
  return (
    <section className="panel j-hero">
      <h1 className="j-h1">🗺️ {t('המסע שלי', 'My journey')}</h1>
      <p className="j-count-down">
        {ex
          ? ex.n === 0
            ? t('היום המבחן! בהצלחה 🍀', 'Exam today! Good luck 🍀')
            : t(`עוד ${ex.n} ימים למבחן ב-${fmt(ex.d)}`, `${ex.n} days to the exam on ${fmt(ex.d)}`)
          : t('המסע הושלם! 🎀', 'Journey complete! 🎀')}
      </p>
      <div className="j-stats">
        <div className="j-stat">
          <b>🌸 {pts}</b>
          <span>{t('פרחים', 'flowers')}</span>
        </div>
        <div className="j-stat">
          <b>🔥 {st.s}</b>
          <span>{t('ימים ברצף', 'day streak')}</span>
        </div>
        <div className="j-stat">
          <b>🃏 {st.joker}</b>
          <span>{t('ג׳וקר השבוע', 'joker this week')}</span>
        </div>
      </div>
      <div className="j-lv">
        <div className="j-lv-t">
          <b>🌟 {t(curL[1], curL[2])}</b>
          <span>{nextL ? t(`עוד ${nextL[0] - pts} פרחים לרמה הבאה`, `${nextL[0] - pts} flowers to the next level`) : t('הרמה הכי גבוהה!', 'Top level!')}</span>
        </div>
        <Bar value={lvPct} className="j-lv-bar" />
      </div>
    </section>
  );
}

/* ---------- the three dogs in their clothes ---------- */
function Dogs({ j }: { j: J }) {
  const t = useT();
  return (
    <div className="j-dogs">
      <div className="j-dogs-row">
        {DOGS.map((n, k) => (
          <div key={n} className="j-dogcard">
            <JDog name={n} wear={wearSvg(j.c.p, n, j.earned, j.lvlNow)} bubble={k === 2 ? 'end' : 'start'} />
            <span>{t(DOG_NAMES[n][0], DOG_NAMES[n][1])}</span>
          </div>
        ))}
      </div>
      <p>{t('בכל עלייה ברמה נפתחים בגדים חדשים בארון. מלבישים אותם למטה 👗', 'Every level opens new clothes in the wardrobe. Dress them up below 👗')}</p>
    </div>
  );
}

/* ---------- what do I already know? ---------- */
function PreBlock({ c }: { c: Ctx }) {
  const t = useT();
  return (
    <div className="j-pre-groups">
      {PRE_GROUPS.map((g, i) => {
        const n = g.items.filter(x => c.p.pre[x.b + ':' + x.k]).length;
        return (
          <details key={g.id} className="j-pre" open={i < 2}>
            <summary>
              <span>{t(g.he, g.en)}</span>
              <b>
                {n}/{g.items.length}
              </b>
            </summary>
            <div className="j-pre-btns">
              <button className="btn small" onClick={() => setPreGroup(g.id, true)}>
                {t('סמני הכל', 'Mark all')}
              </button>
              <button className="btn small quiet" onClick={() => setPreGroup(g.id, false)}>
                {t('נקי הכל', 'Clear all')}
              </button>
            </div>
            <div className="j-pre-grid">
              {g.items.map(x => {
                const on = !!c.p.pre[x.b + ':' + x.k];
                return (
                  <button key={x.id} className={'j-pre-c' + (on ? ' on' : '')} aria-pressed={on} onClick={() => togglePre(x.b, x.k)}>
                    <bdi dir="ltr">
                      {on ? '✓ ' : ''}
                      {x.k} · {x.name}
                    </bdi>
                  </button>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}

/* ---------- the journey map: 3 stages of day stations ---------- */
function JourneyMap({ j, sel, onPick }: { j: J; sel: string; onPick: (d: string) => void }) {
  const t = useT();
  const phases: [string, string, string][] = [
    [FIRST, '2026-12-13', t('שלב 1 · מיקוד ל-13.12', 'Stage 1 · focus for 13.12')],
    ['2026-12-14', '2026-12-27', t('שלב 2 · סבב 1 על כל החומר', 'Stage 2 · round 1, all the material')],
    ['2026-12-28', LAST, t('שלב 3 · סבב 2, העמקה ומבחני דמה', 'Stage 3 · round 2, deepening and mocks')],
  ];
  const leni = wearSvg(j.c.p, 'leni', j.earned, j.lvlNow);
  return (
    <div className="panel j-map">
      {phases.map(([a, b, title]) => (
        <Phase key={a} title={title} days={JPLAN.filter(p => p.d >= a && p.d <= b).map(p => p.d)} c={j.c} sel={sel} onPick={onPick} leni={leni} />
      ))}
      <div className="j-legend">
        <span>
          <i className="j-key done" />
          {t('הושלם', 'Done')}
        </span>
        <span>
          <i className="j-key part" />
          {t('בתהליך', 'In progress')}
        </span>
        <span>
          <i className="j-key late" />
          {t('עבר ועוד לא הושלם', 'Past, not finished')}
        </span>
        <span>
          <i className="j-key today" />
          {t('היום', 'Today')}
        </span>
        <span>🏰 {t('מבחן', 'Exam')}</span>
      </div>
    </div>
  );
}

function Phase({ title, days, c, sel, onPick, leni }: { title: string; days: string[]; c: Ctx; sel: string; onPick: (d: string) => void; leni: string }) {
  const en = useLang() === 'en';
  const track = useRef<HTMLDivElement>(null);
  /* bring today (or the selected day) into view inside the track, without moving the page */
  useLayoutEffect(() => {
    const el = track.current;
    if (!el) return;
    const st = el.querySelector<HTMLElement>('.j-st.today') || el.querySelector<HTMLElement>('.j-st.sel');
    if (!st) return;
    const a = el.getBoundingClientRect(), b = st.getBoundingClientRect();
    el.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2) });
  }, []);
  return (
    <div className="j-phase">
      <div className="j-phase-t">{title}</div>
      <div className="j-track" ref={track}>
        {days.map(d => {
          const p = BY_DAY[d];
          const s = dayStat(c, d);
          const isToday = d === c.today;
          const cls = ['j-st', s.full ? 'done' : s.k ? 'part' : '', isToday ? 'today' : '', p.k === 'exam' ? 'exam' : '', d === sel ? 'sel' : '', d < c.today && !s.full ? 'late' : '']
            .filter(Boolean)
            .join(' ');
          return (
            <button key={d} className={cls} onClick={() => onPick(d)} title={`${weekday(d, en)} ${fmt(d)}`} aria-label={`${weekday(d, en)} ${fmt(d)}`} aria-current={isToday ? 'date' : undefined}>
              {isToday && (
                <span className="j-st-dog" aria-hidden="true">
                  <Dog name="leni" wear={leni} />
                </span>
              )}
              <b>{p.k === 'exam' ? '🏰' : s.full ? '✓' : toDate(d).getDate()}</b>
              <small>{weekdayShort(d, en)}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Hila's garden: a flower for every 25 points ---------- */
function Garden({ pts }: { pts: number }) {
  const t = useT();
  const plants = plantCount(pts);
  /* plants that are new since the last visit grow in one after another */
  const shown = useRef<number>(plan.get().seen.g || 0);
  const base = shown.current;
  useEffect(() => {
    shown.current = plants;
    if ((plan.get().seen.g || 0) !== plants)
      plan.update(d => {
        d.seen.g = plants;
      });
  }, [plants]);
  const counts: Record<string, number> = {};
  FLOWERS.forEach(f => (counts[f[0]] = 0));
  const bed = [];
  for (let k = 0; k < plants; k++) {
    const kind = plantKind(k);
    counts[kind]++;
    const isNew = k >= base;
    bed.push(
      <motion.span
        key={k}
        className="j-plant"
        initial={isNew ? { scaleY: 0, opacity: 0 } : false}
        animate={{ scaleY: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: Math.max(0, k - base) * 0.08 }}
      >
        <Flower kind={kind} />
      </motion.span>,
    );
  }
  const toNext = GARDEN_STEP - (pts % GARDEN_STEP);
  return (
    <div className="panel j-garden">
      <div className="j-bed">{bed.length ? bed : <p className="j-note">{t('הגינה עוד ריקה. כל 25 פרחים שצוברים מצמיחים כאן פרח אמיתי 🌱', 'The garden is still empty. Every 25 flowers you earn grows a real flower here 🌱')}</p>}</div>
      <div className="j-gkinds">
        {FLOWERS.map(f => (
          <span key={f[0]}>
            <Flower kind={f[0]} className="j-gk" />
            {t(f[1], f[2])} · <b>{counts[f[0]]}</b>
          </span>
        ))}
      </div>
      <p className="j-note">{plants >= GARDEN_MAX ? t('הגינה מלאה! 💐', 'The garden is full! 💐') : t(`עוד ${toNext} פרחים והפרח הבא צומח בגינה`, `${toNext} more flowers and the next one blooms`)}</p>
    </div>
  );
}

/* ---------- the dogs' wardrobe ---------- */
function Wardrobe({ j }: { j: J }) {
  const t = useT();
  const [dog, setDog] = useState<DogName>('leo');
  const unlockText = (u: { start?: number; lvl?: number; badge?: string }) => {
    if (u.start) return t('פתוח מההתחלה', 'Open from the start');
    if (u.lvl != null) return t(`נפתח ברמה: ${LEVELS[u.lvl][1]}`, `Unlocks at level: ${LEVELS[u.lvl][2]}`);
    const b = badgeById(u.badge);
    return b ? t(`נפתח עם התג ${b.e} ${b.h}`, `Unlocks with the badge ${b.e} ${b.en}`) : '';
  };
  const worn = j.c.p.wear?.[dog] || {};
  return (
    <div className="panel j-ward">
      <div className="j-wdogs">
        {DOGS.map(n => (
          <button key={n} aria-pressed={dog === n} className={'j-wd' + (dog === n ? ' on' : '')} onClick={() => setDog(n)}>
            <Dog name={n} wear={wearSvg(j.c.p, n, j.earned, j.lvlNow)} />
            <span>{t(DOG_NAMES[n][0], DOG_NAMES[n][1])}</span>
          </button>
        ))}
      </div>
      <div className="j-wgrid">
        {WARDROBE.filter(it => fits(it, dog)).map(it => {
          const open = itemOpen(it, j.earned, j.lvlNow), on = worn[it.slot] === it.id;
          return (
            <button key={it.id} className={'j-wi' + (open ? '' : ' lock') + (on ? ' on' : '')} disabled={!open} aria-pressed={on} onClick={() => wear(dog, it.id)}>
              <Dog name={dog} wear={it.svg} />
              <b>
                {open ? '' : '🔒 '}
                {t(it.he, it.en)}
              </b>
              <small>{on ? t('לובש/ת עכשיו ✓', 'Wearing now ✓') : open ? t('לחיצה כדי להלביש', 'Tap to wear') : unlockText(it.unlock || {})}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- my progress ---------- */
function Progress({ c }: { c: Ctx }) {
  const t = useT();
  const rows: { key: string; label: string; v: number; tone?: string }[] = [
    ...(['ch', 'bi', 'ap'] as Branch[]).map(b => ({ key: b, label: `${SUBJ[b].i} ${t(SUBJ[b].h, SUBJ[b].e)}`, v: pct(c, LESSONS.filter(x => x.b === b)), tone: 'j-' + b })),
    { key: 'r1', label: '🔁 ' + t('סבב 1 (עד 26.12)', 'Round 1 (to 26.12)'), v: pct(c, R1) },
    { key: 'r2', label: '🔁 ' + t('סבב 2 (עד 20.1)', 'Round 2 (to 20.1)'), v: pct(c, R2) },
  ];
  return (
    <div className="panel j-progs">
      {rows.map(r => (
        <div key={r.key} className="j-prog">
          <span>{r.label}</span>
          <Bar value={r.v} tone={r.tone} />
          <b>{r.v}%</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- gift vouchers ---------- */
function Vouchers({ j }: { j: J }) {
  const t = useT();
  return (
    <div className="j-vous">
      {VOUCHERS.map(v => {
        const open = j.earned.has(v.when), red = j.c.p.red[v.id], b = badgeById(v.when);
        return (
          <div key={v.id} className={'j-vou' + (open ? ' open' : '') + (red ? ' red' : '')}>
            <div className="j-vou-e" aria-hidden="true">
              {open ? v.e : '🔒'}
            </div>
            <div className="j-vou-b">
              <div className="j-vou-k">{t('שובר מתנה · למימוש אצלי', 'Gift voucher · redeem with me')}</div>
              <div className="j-vou-t">{open ? t(v.t, v.te) : t('הפתעה נעולה', 'A locked surprise')}</div>
              {open && v.note && <Txt as="div" className="j-vou-n" text={t(v.note, v.notee || v.note)} />}
              <div className="j-vou-w">
                {red ? (
                  t(`מומש ב-${fmt(red)} 💗`, `Redeemed on ${fmt(red)} 💗`)
                ) : open ? (
                  <ConfirmButton className="btn small good j-vou-btn" confirm={t('לחיצה נוספת מסמנת שמימשת', 'Tap again to mark it redeemed')} onConfirm={() => redeem(v.id)}>
                    {t('לממש 💝', 'Redeem 💝')}
                  </ConfirmButton>
                ) : (
                  <>
                    {t('נפתח כש', 'Unlocks with')}: {b ? b.e + ' ' + t(b.h, b.en) : ''}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
