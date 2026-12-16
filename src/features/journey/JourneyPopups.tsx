/* Celebration pop-ups of the journey (the old jCheck / jPopNext / jPopClose).
   Mounted once by the app shell. It looks for new badges, vouchers they unlock and level-ups,
   shows them one by one, and saves seen.b / seen.lvl exactly like before. */
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { plan, progress } from '../../state/stores';
import { useT } from '../../lib/i18n';
import { petals } from '../../ui/kit';
import { badgeById, check, LEVELS, newItems, today, VOUCHERS, type Pop } from './rules';
import './journey.css';

export function JourneyPopups() {
  const p = plan.use(s => s);
  const best = progress.use(s => s.best);
  const [ready, setReady] = useState(false);
  const [queue, setQueue] = useState<Pop[]>([]);
  const [cur, setCur] = useState<Pop | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = setTimeout(() => setReady(true), 600);
    return () => clearTimeout(h);
  }, []);

  /* jCheck: whenever the plan or the quiz scores change (reads the latest saved state, so it never doubles) */
  useEffect(() => {
    if (!ready) return;
    const r = check({ p: plan.get(), best: progress.get().best, today: today() });
    if (r.pops.length) setQueue(q => [...q, ...r.pops]);
    if (r.seen) {
      const seen = r.seen;
      plan.update(d => {
        d.seen.b = seen.b;
        d.seen.lvl = seen.lvl;
      });
    }
  }, [p, best, ready]);

  /* jPopNext */
  useEffect(() => {
    if (busy || cur || !queue.length) return;
    const [next, ...rest] = queue;
    setQueue(rest);
    setCur(next);
    setBusy(true);
    petals(next.type === 'voucher' ? 45 : 28);
  }, [busy, cur, queue]);

  const close = useCallback(() => setCur(null), []);
  useEffect(() => {
    if (!cur) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [cur, close]);

  return (
    <AnimatePresence onExitComplete={() => setTimeout(() => setBusy(false), 250)}>
      {cur && (
        <motion.div key="j-pop" className="modal-back j-pop-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={e => e.target === e.currentTarget && close()}>
          <PopCard pop={cur} onClose={close} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PopCard({ pop, onClose }: { pop: Pop; onClose: () => void }) {
  const t = useT();
  const items = (list: ReturnType<typeof newItems>) => list.map(i => i.e + ' ' + t(i.he, i.en)).join(', ');
  let title = '', e = '', m = '', s = '';
  const isV = pop.type === 'voucher';
  if (pop.type === 'badge') {
    const b = badgeById(pop.id);
    const its = newItems(99, 99, [pop.id]);
    title = t('תג חדש!', 'New badge!');
    e = b?.e || '🏅';
    m = b ? t(b.h, b.en) : '';
    s = its.length ? t('ובגד חדש בארון של הכלבים: ', 'And something new in the dogs’ wardrobe: ') + items(its) : '';
  } else if (pop.type === 'voucher') {
    const v = VOUCHERS.find(x => x.id === pop.id);
    title = t('שובר מתנה חדש נפתח! 💝', 'A new gift voucher! 💝');
    e = v?.e || '💝';
    m = v ? t(v.t, v.te) : '';
    s = (v?.note ? t(v.note, v.notee || v.note) + ' · ' : '') + t('למימוש אצלי. אפשר למצוא אותו בעמוד "המסע שלי"', 'Redeem it with me. You’ll find it on the “My journey” page');
  } else {
    const its = newItems(pop.from, pop.lvl, []);
    title = t('עלית רמה!', 'Level up!');
    e = '🌟';
    m = t(LEVELS[pop.lvl][1], LEVELS[pop.lvl][2]);
    s = its.length ? t('חדש בארון של הכלבים: ', 'New in the dogs’ wardrobe: ') + items(its) : '';
  }
  return (
    <motion.div
      className={'j-pop' + (isV ? ' voucher' : '')}
      role="dialog"
      aria-modal="true"
      aria-labelledby="j-pop-t"
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.9, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 18 }}
    >
      <div className="j-pop-t" id="j-pop-t">
        {title}
      </div>
      <motion.div className="j-pop-e" aria-hidden="true" initial={{ scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.1 }}>
        {e}
      </motion.div>
      <div className="j-pop-m">{m}</div>
      {s && <div className="j-pop-s">{s}</div>}
      <button className="btn primary" autoFocus onClick={onClose}>
        {t('יאי! 🎉', 'Yay! 🎉')}
      </button>
    </motion.div>
  );
}
