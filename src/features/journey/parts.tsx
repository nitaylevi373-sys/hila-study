/* Pieces shared by the journey page and the home card. */
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Dog, Flower } from '../../ui/Art';
import { Bar } from '../../ui/kit';
import { Txt } from '../../ui/Rich';
import { useLang, useT } from '../../lib/i18n';
import { toggleItem, useDogFx } from './actions';
import {
  BY_DAY, dayStat, FLOWERS, fmt, hasBonus, isDone, isLocked, KINDS, LEVELS, PTS, TASKS, weekday, type Ctx, type DogName, type Item, type Kind,
} from './rules';

/* ---------- a dog that hops and talks when Hila checks something ---------- */
export function JDog({ name, wear, className, bubble = 'end' }: { name: DogName; wear: string; className?: string; bubble?: 'start' | 'end' }) {
  const { n, msg, big } = useDogFx();
  const first = useRef(n);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  const [say, setSay] = useState<string | null>(null);
  const [floats, setFloats] = useState<{ id: number; kind: string }[]>([]);

  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      clearTimeout(sayTimer.current);
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  useEffect(() => {
    if (n === first.current) return;
    first.current = n;
    if (!reduce && scope.current)
      animate(
        scope.current,
        big ? { y: [0, -16, 0, -16, 0, 0], rotate: [0, -12, 0, 12, 0, 0] } : { y: [0, -14, 0, -5, 0], rotate: [0, -6, 0, 0, 0] },
        big ? { duration: 1.1, times: [0, 0.2, 0.4, 0.6, 0.8, 1] } : { duration: 0.6, times: [0, 0.35, 0.6, 0.8, 1] },
      );
    setSay(msg);
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSay(null), 2600);
    const id = n;
    setFloats(f => [...f, { id, kind: FLOWERS[Math.floor(Math.random() * 4)][0] }]);
    timers.current.push(setTimeout(() => setFloats(f => f.filter(x => x.id !== id)), 1500));
  }, [n, msg, big, reduce, animate, scope]);

  return (
    <div className={'j-dogbox ' + (className || '')}>
      <div ref={scope} className="j-dog">
        <Dog name={name} wear={wear} />
      </div>
      <AnimatePresence>
        {floats.map(f => (
          <motion.span
            key={f.id}
            className="j-float"
            initial={{ y: 0, scale: 0.4, opacity: 0 }}
            animate={{ y: [0, -10, -60], scale: [0.4, 1, 0.9], opacity: [0, 1, 0], rotate: [0, 0, 25] }}
            transition={{ duration: 1.4, ease: 'easeOut', times: [0, 0.2, 1] }}
          >
            <Flower kind={f.kind} />
          </motion.span>
        ))}
      </AnimatePresence>
      <AnimatePresence>
        {say && (
          <motion.div key={say + n} className={'j-bub ' + bubble} role="status" initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }}>
            {say}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- small pieces ---------- */
export function KindPill({ k }: { k: Kind }) {
  const t = useT();
  const v = KINDS[k];
  return (
    <span className={'j-pill k-' + k}>
      {v[2]} {t(v[0], v[1])}
    </span>
  );
}

export function StatsChips({ pts, lvl, s }: { pts: number; lvl: number; s: number }) {
  const t = useT();
  return (
    <div className="j-chips">
      <span className="j-chip">🌸 {pts} {t('פרחים', 'flowers')}</span>
      <span className="j-chip">🔥 {s} {t(s === 1 ? 'יום ברצף' : 'ימים ברצף', 'day streak')}</span>
      <span className="j-chip">🌟 {t(LEVELS[lvl][1], LEVELS[lvl][2])}</span>
    </div>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span className="j-chk" aria-hidden="true">
      {on && (
        <motion.span initial={{ scale: 0.6 }} animate={{ scale: [0.6, 1.2, 1] }} transition={{ duration: 0.35 }}>
          ✓
        </motion.span>
      )}
    </span>
  );
}

/** one lesson or task of the plan (the old jRow) */
export function Row({ c, x, showDate }: { c: Ctx; x: Item; showDate?: boolean }) {
  const t = useT();
  const on = isDone(c, x.id);
  if (x.task) {
    const locked = isLocked(c, x);
    return (
      <div className={'j-row task' + (on ? ' on' : '')}>
        <button className="j-it" disabled={locked} aria-pressed={on} onClick={() => toggleItem(x.id)}>
          <Check on={on} />
          <span className="j-nm">
            {x.kind === 'exam' ? '🎯 ' : ''}
            {t(TASKS[x.kind][0], TASKS[x.kind][1])}
            {showDate ? ` · ${fmt(x.d)}` : ''}
            {locked && <small>{t('נפתח ביום המבחן', 'Opens on exam day')}</small>}
          </span>
          <span className="j-pts">+{x.kind === 'exam' ? PTS.exam : PTS.task}</span>
        </button>
      </div>
    );
  }
  const code = x.k === 'R' || x.k === 'C' ? '★' : x.k;
  return (
    <div className={'j-row b-' + x.b + (on ? ' on' : '')}>
      <button className="j-it" aria-pressed={on} onClick={() => toggleItem(x.id)}>
        <Check on={on} />
        <b className="j-code" dir="ltr">
          {code}
        </b>
        <span className="j-nm" dir="ltr">
          {x.name}
          {showDate && <small> · {fmt(x.d)}</small>}
        </span>
        {hasBonus(c, x) && (
          <span className="j-star" title={t('70%+ בתרגול', '70%+ in practice')}>
            ⭐
          </span>
        )}
      </button>
      {x.topic && (
        <Link className="j-go" to={`/topic/${x.topic}/quiz`} title={t('לתרגול באפליקציה', 'Practice in the app')}>
          {t('תרגול', 'Practice')}
        </Link>
      )}
    </div>
  );
}

/** the tasks of one day (the old jDayBlock). `compact` (home card) shows 5 rows + "and N more" */
export function DayBlock({ c, d, compact }: { c: Ctx; d: string; compact?: boolean }) {
  const t = useT();
  const en = useLang() === 'en';
  const nav = useNavigate();
  const p = BY_DAY[d];
  if (!p) return null;
  const st = dayStat(c, d);
  const pc = st.n ? Math.round((100 * st.k) / st.n) : 0;
  let rows = st.it;
  let more = 0;
  if (compact && rows.length > 6) {
    more = rows.length - 5;
    rows = rows.slice(0, 5);
  }
  return (
    <div className="j-dayblock">
      <div className="j-day-h">
        <div className="j-day-t">
          <b>
            {weekday(d, en)} {fmt(d)}
          </b>
          <KindPill k={p.k} />
        </div>
        <span className="j-count">
          {st.k}/{st.n}
        </span>
      </div>
      <Bar value={pc} tone={st.full ? 'sage' : 'rose'} className="j-daybar" />
      {p.n && <Txt as="p" className="j-note" text={t(p.n, p.ne || p.n)} />}
      <div className="j-list">
        {rows.map(x => (
          <Row key={x.id} c={c} x={x} />
        ))}
        {more > 0 && (
          <button className="j-more" onClick={() => nav('/journey')}>
            {t(`ועוד ${more} שיעורים ←`, `and ${more} more lessons →`)}
          </button>
        )}
      </div>
    </div>
  );
}
