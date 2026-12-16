/* Pieces shared by the three games: language helpers, the progress bar with Leo, the results screen,
   and the small motion feedback (a wrong pick shakes, a right pick pops). */
import { animate, motion } from 'motion/react';
import { useCallback, type ReactNode } from 'react';
import { labText, useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { games } from '../../state/stores';
import { Dog, Lily } from '../../ui/Art';
import { petals } from '../../ui/kit';
import { Txt } from '../../ui/Rich';

export type Kind = 'sort' | 'order' | 'atlas';

/** the saved key of a game's best score. Never change this format: it holds Hila's real progress. */
export const bestKey = (topicId: string, kind: Kind, idx: number) => `${topicId}:${kind}:${idx}`;

/** content text of the games, translated in English mode (like the old deep() translation) */
export function useLabText() {
  const c = useContent();
  const lang = useLang();
  return useCallback((s: string) => labText(c, s, lang), [c, lang]);
}

/** a content string of the games: translated in English, word order fixed in Hebrew */
export function LT({ s, as, className }: { s: string; as?: 'span' | 'div' | 'b'; className?: string }) {
  const L = useLabText();
  return <Txt as={as} className={className} dir="auto" text={L(s)} />;
}

/** an English part name inside Hebrew text */
export const Part = ({ n, className }: { n: string; className?: string }) => (
  <bdi dir="ltr" className={className}>
    {n}
  </bdi>
);

/* ---------- motion feedback (only as a reaction to her action) ---------- */
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function shake(el: Element | null | undefined) {
  if (!el || still()) return;
  animate(el, { x: [0, -6, 6, -5, 5, 0] }, { duration: 0.4, ease: 'easeInOut' });
}
export function pop(el: Element | null | undefined) {
  if (!el || still()) return;
  animate(el, { scale: [1, 1.05, 1] }, { duration: 0.3, ease: 'easeOut' });
}

/** the arrow at the end of a "next" button points the way the page reads */
export function useArrow() {
  const lang = useLang();
  return lang === 'en' ? '→' : '←';
}

/* ---------- top line + progress with Leo walking along ---------- */
export function LabHead({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="lab-head">
      <span>{left}</span>
      <span>{right}</span>
    </div>
  );
}

export function LabProgress({ i, n }: { i: number; n: number }) {
  const p = n ? (100 * i) / n : 0;
  return (
    <div className="lab-prog" role="progressbar" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}>
      <motion.i initial={false} animate={{ width: `${p}%` }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} />
      <Dog name="leo" className="lab-prog-dog" style={{ insetInlineStart: `calc(${p}% - ${(p * 0.5).toFixed(1)}px)` }} />
    </div>
  );
}

/* ---------- finishing a game ---------- */
/** saves the best score (first-try %) and celebrates; call it from the click that ends the game */
export function finishGame(topicId: string, kind: Kind, idx: number, score: number, n: number) {
  const pct = n ? Math.round((100 * score) / n) : 0;
  const key = bestKey(topicId, kind, idx);
  games.update(g => {
    g.best[key] = Math.max(g.best[key] || 0, pct);
  });
  if (pct >= 75) petals(pct >= 90 ? 40 : 22);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  return pct;
}

export function LabResults({ score, n, onAgain, onAll, review }: { score: number; n: number; onAgain: () => void; onAll: () => void; review?: ReactNode }) {
  const t = useT();
  const pct = n ? Math.round((100 * score) / n) : 0;
  const msg = pct >= 90 ? t('מצוין!', 'Excellent!') : pct >= 70 ? t('טוב מאוד', 'Very good') : pct >= 50 ? t('כיוון טוב', 'Good direction') : t('שווה לנסות שוב', 'Worth another try');
  const tone = pct >= 70 ? 'good' : pct >= 50 ? 'mid' : 'low';
  return (
    <motion.section className="panel lab-result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <Lily className="lab-result-lily" />
      <div className={'lab-result-pct tone-' + tone}>{pct}%</div>
      <h3 className="lab-result-line">
        {t(`${score} מתוך ${n} בניסיון הראשון · ${msg}`, `${score} of ${n} on the first try · ${msg}`)}
      </h3>
      <div className="btn-row">
        <button className="btn primary" onClick={onAgain} autoFocus>
          {t('שוב', 'Again')}
        </button>
        <button className="btn" onClick={onAll}>
          {t('לכל המשחקים', 'All games')}
        </button>
      </div>
      {review && (
        <div className="lab-review">
          <h4>{t('על מה כדאי לחזור:', 'What to review:')}</h4>
          {review}
        </div>
      )}
    </motion.section>
  );
}

/** the feedback box under a question */
export function Feedback({ tone, children }: { tone: 'ok' | 'no' | 'idle'; children: ReactNode }) {
  return (
    <motion.div className={'lab-fb ' + tone} role="status" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      {children}
    </motion.div>
  );
}
