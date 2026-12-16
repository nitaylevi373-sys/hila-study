import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useContent } from '../../content';
import { useLang, useT } from '../../lib/i18n';
import { dog } from '../../state/stores';
import { Dog } from '../../ui/Art';
import './buddy.css';

/* Buddy, the black dachshund: shows up now and then at the side, never in the way (old "pest" dog).
   Tap him for a menu (stay / nap for an hour / don't come again), drag him anywhere; the spot is remembered. */
const DW = 110, DH = 52;
const allowed = () => {
  const d = dog.get();
  return d.mode !== 'off' && !(d.snooze && d.snooze > Date.now());
};
// while she is answering or flipping cards Buddy stays quiet
const studying = () => !!document.querySelector('.qz-card, .fc, .lab-game, .xm-run');

export function Buddy() {
  const c = useContent();
  const lang = useLang();
  const t = useT();
  const D = dog.use(v => v);
  const [on, setOn] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [pos, setPos] = useState({ x: 12, y: 0 });
  const [drag, setDrag] = useState(false);
  const leaveT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sayT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const st = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);

  const place = useCallback(() => {
    const W = innerWidth, H = innerHeight;
    const d = dog.get();
    const bottomGap = W < 860 ? 64 + 18 : 14; // stay above the bottom bar on phones
    const fx = d.fx != null ? d.fx : 12 / W;
    const fy = d.fy != null ? d.fy : (H - DH - bottomGap) / H;
    setPos({ x: Math.max(4, Math.min(W - DW - 4, fx * W)), y: Math.max(8, Math.min(H - DH - 8, fy * H)) });
  }, []);

  const talk = (msg: string, ms?: number) => {
    setSay(msg);
    clearTimeout(sayT.current);
    if (ms) sayT.current = setTimeout(() => setSay(null), ms);
  };
  const out = useCallback((line?: string) => {
    clearTimeout(leaveT.current);
    setMenu(false);
    if (line) {
      setSay(line);
      setTimeout(() => {
        setOn(false);
        setSay(null);
      }, 1800);
    } else {
      setOn(false);
      setSay(null);
    }
  }, []);
  const come = useCallback(
    (line?: string) => {
      if (!allowed()) return;
      place();
      setOn(true);
      setMenu(false);
      if (line && !studying()) setTimeout(() => talk(line, 4500), 700);
      clearTimeout(leaveT.current);
      leaveT.current = setTimeout(() => out(), 45000);
    },
    [place, out],
  );

  // first visit after 20s, then every 3–5 minutes while the page is visible
  useEffect(() => {
    const lines = c.lines.buddy;
    const first = setTimeout(() => come(t('היי, זה באדי. אני פה בצד, לחצי עליי אם אני מפריע', 'Hi, it’s Buddy. I’m over here – tap me if I’m in the way')), 20000);
    let loop: ReturnType<typeof setTimeout>;
    const next = () => {
      loop = setTimeout(() => {
        if (!document.hidden) {
          const l = lines[Math.floor(Math.random() * lines.length)];
          come(lang === 'en' ? l.en : l.he);
        }
        next();
      }, 180000 + Math.random() * 120000);
    };
    next();
    return () => {
      clearTimeout(first);
      clearTimeout(loop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const r = () => on && place();
    addEventListener('resize', r);
    return () => removeEventListener('resize', r);
  }, [on, place]);

  // turned back on from the settings
  const wasOff = useRef(D.mode === 'off');
  useEffect(() => {
    if (wasOff.current && D.mode !== 'off') come(t('חזרתי! אהיה פה בצד', 'I’m back! I’ll stay on the side'));
    if (D.mode === 'off') out();
    wasOff.current = D.mode === 'off';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [D.mode]);

  const stay = () => {
    setMenu(false);
    setSay(null);
    clearTimeout(leaveT.current);
    leaveT.current = setTimeout(() => out(), 45000);
  };
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    st.current = { x: e.clientX, y: e.clientY, l: pos.x, t: pos.y, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 6) return;
    if (!s.moved) {
      s.moved = true;
      setDrag(true);
      setMenu(false);
      setSay(null);
      clearTimeout(leaveT.current);
    }
    setPos({ x: Math.max(4, Math.min(innerWidth - DW - 4, s.l + dx)), y: Math.max(8, Math.min(innerHeight - DH - 8, s.t + dy)) });
  };
  const onUp = () => {
    const s = st.current;
    if (!s) return;
    st.current = null;
    setDrag(false);
    if (s.moved) {
      dog.update(d => {
        d.fx = pos.x / innerWidth;
        d.fy = pos.y / innerHeight;
      });
      leaveT.current = setTimeout(() => out(), 45000);
    } else if (menu) stay();
    else {
      setMenu(true);
      clearTimeout(leaveT.current);
      setSay('menu');
    }
  };

  const flip = pos.x + DW / 2 > innerWidth / 2;
  const below = pos.y < 150;
  return (
    <AnimatePresence>
      {on && (
        <motion.div
          className={'buddy' + (flip ? ' flip' : '') + (below ? ' below' : '') + (drag ? ' dragging' : '')}
          style={{ left: pos.x, top: pos.y }}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          aria-live="polite"
        >
          <AnimatePresence>
            {say && (
              <motion.div className="buddy-say" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                {say === 'menu' ? (
                  <>
                    <b>{t('היי, זה באדי! מה תרצי?', 'Hi, it’s Buddy! What would you like?')}</b>
                    <button onClick={stay}>{t('להישאר, זה בסדר', 'Stay, it’s fine')}</button>
                    <button
                      onClick={() => {
                        dog.update(d => void (d.snooze = Date.now() + 3600e3));
                        out(t('טוב, הולך לנמנם. נתראה עוד שעה', 'OK, going for a nap. See you in an hour'));
                      }}
                    >
                      {t('ללכת לנמנם לשעה', 'Go nap for an hour')}
                    </button>
                    <button
                      onClick={() => {
                        wasOff.current = true;
                        dog.update(d => void (d.mode = 'off'));
                        setMenu(false);
                        setSay(t('בסדר, לא אופיע יותר. אפשר להחזיר אותי בהגדרות', 'OK, I won’t show up again. You can bring me back in the settings'));
                        setTimeout(() => setOn(false), 2200);
                      }}
                    >
                      {t('לא להופיע יותר', 'Don’t show up again')}
                    </button>
                    <small>{t('אפשר גם לגרור אותי לכל מקום במסך', 'You can also drag me anywhere on the screen')}</small>
                  </>
                ) : (
                  say
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="buddy-dog" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} role="button" aria-label={t('באדי', 'Buddy')}>
            <Dog name="buddy" />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
