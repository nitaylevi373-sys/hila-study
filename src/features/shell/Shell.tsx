import { AnimatePresence, motion } from 'motion/react';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router';
import { useContent } from '../../content';
import { useT } from '../../lib/i18n';
import { srsDue, wrongIds } from '../../lib/learning';
import { effectiveTheme, progress, srs, usePrefs } from '../../state/stores';
import { ArtDefs, Dog, Icon, Lily } from '../../ui/Art';
import { Bubble } from '../../ui/Bubble';
import { Toaster } from '../../ui/kit';
import { Buddy } from '../buddy/Buddy';
import { JourneyPopups } from '../journey/JourneyPopups';
import { SyncDot } from '../settings/SyncDot';
import { APP_DATE, APP_VERSION } from '../../version';

function useBadges() {
  const c = useContent();
  const P = progress.use(v => v);
  const S = srs.use(v => v);
  return useMemo(() => {
    const d = srsDue(c, S);
    return { review: d.cards.length + d.qs.length, wrong: wrongIds(c, P).length };
  }, [c, P, S]);
}

/* ---------- page transitions, app style ----------
   going deeper slides the new page in from the side (from the left in Hebrew, from the right in English),
   going back slides it the other way, and switching between the main sections is a soft fade. */
const MAIN = ['/', '/journey', '/review', '/practice', '/mock', '/mistakes', '/exams', '/cheat', '/settings', '/search'];
const isMain = (p: string) => MAIN.includes(p);
// the topic tabs (/topic/x/quiz…) are one page: switching tabs must not slide the whole page
const pageKey = (p: string) => p.replace(/^(\/topic\/[^/]+)\/(sum|fc|quiz|lab)$/, '$1');
type Move = { kind: 'fade' | 'slide'; dir: 1 | -1 };
const narrow = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width: 1023px)').matches;
const pageV = {
  enter: (m: Move) => (m.kind === 'fade' ? { opacity: 0, y: 8, x: 0 } : { opacity: 0.4, x: 56 * m.dir, y: 0 }),
  center: (m: Move) => ({
    opacity: 1,
    x: 0,
    y: 0,
    transition: m.kind === 'fade' ? { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const } : { type: 'spring' as const, stiffness: 420, damping: 40, mass: 0.75 },
  }),
};
function useMove(path: string): Move {
  const navType = useNavigationType();
  const prev = useRef(path);
  const move = useRef<Move>({ kind: 'fade', dir: 1 });
  if (pageKey(prev.current) !== pageKey(path)) {
    const rtl = document.documentElement.dir === 'rtl';
    const back = navType === 'POP' || (isMain(path) && !isMain(prev.current));
    const fade = !narrow() || (isMain(path) && isMain(prev.current));
    // forward: the new page comes from the reading end (left in Hebrew, right in English)
    const dir = ((back ? -1 : 1) * (rtl ? -1 : 1)) as 1 | -1;
    move.current = { kind: fade ? 'fade' : 'slide', dir };
    prev.current = path;
  }
  return move.current;
}

/* if a screen ever fails, show a friendly message instead of an empty page */
class ScreenGuard extends Component<{ children: ReactNode; reset: string; t: (he: string, en: string) => string }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidUpdate(prev: { reset: string }) {
    if (prev.reset !== this.props.reset && this.state.err) this.setState({ err: false });
  }
  render() {
    const { t } = this.props;
    if (!this.state.err) return this.props.children;
    return (
      <div className="page">
        <div className="panel empty">
          <Dog name="buddy" />
          <h3>{t('אופס, המסך הזה לא נטען', 'Oops, this screen did not load')}</h3>
          <p className="muted">{t('ההתקדמות שלך שמורה. נסי שוב, ואם זה חוזר, רענני את הדף.', 'Your progress is saved. Try again, and if it happens again, refresh the page.')}</p>
          <button className="btn primary" onClick={() => this.setState({ err: false })}>
            {t('לנסות שוב', 'Try again')}
          </button>
        </div>
      </div>
    );
  }
}

export function Shell() {
  const t = useT();
  const loc = useLocation();
  const { lang, theme, setLang, setTheme } = usePrefs();
  const badges = useBadges();
  const [more, setMore] = useState(false);
  const move = useMove(loc.pathname);

  useEffect(() => {
    setMore(false);
  }, [loc.pathname]);
  const pk = pageKey(loc.pathname);
  useEffect(() => {
    window.scrollTo({ top: 0 }); // (newer browsers return a promise here: keep it out of the effect's return)
  }, [pk]);

  const nav = [
    { to: '/', label: t('בית', 'Home'), icon: Icon.home, end: true },
    { to: '/journey', label: t('המסע שלי', 'My journey'), icon: Icon.map },
    { to: '/review', label: t('חזרה מרווחת', 'Spaced review'), icon: Icon.review, n: badges.review },
    { to: '/practice', label: t('מבחן מעורב', 'Practice exam'), icon: Icon.exam },
    { to: '/mock', label: t('מבחן מדומה', 'Mock exam'), icon: Icon.clock },
    { to: '/mistakes', label: t('הטעויות שלי', 'My mistakes'), icon: Icon.mistake, n: badges.wrong },
    { to: '/exams', label: t('מבחני קבלה', 'Entrance exams'), icon: Icon.hospital },
    { to: '/cheat', label: t('דף נוסחאות', 'Formula sheet'), icon: Icon.sigma },
  ];
  const bottom = [nav[0], nav[1], nav[3], nav[2]];
  const rest = nav.filter(n => !bottom.includes(n));
  const at = (to: string) => (to === '/' ? loc.pathname === '/' : loc.pathname === to || loc.pathname.startsWith(to + '/'));
  const topActive = nav.findIndex(n => at(n.to));
  const restActive = rest.some(n => at(n.to)) || at('/settings') || at('/search');
  // the bubble sits on the open section; "More" holds it while the sheet is open or one of its pages is shown
  const bottomActive = more ? bottom.length : bottom.findIndex(n => at(n.to)) >= 0 ? bottom.findIndex(n => at(n.to)) : restActive ? bottom.length : -1;

  return (
    <>
      <ArtDefs />
      <Lily className="deco deco-1" />
      <Lily className="deco deco-2" />
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label={t('לדף הבית', 'Home')}>
            <span className="brand-dogs">
              <Dog name="leo" />
              <Dog name="leni" />
              <Dog name="buddy" />
            </span>
            <span className="brand-name">
              <b>{t('אפליקציית הלימודים המדהימה', 'The Amazing Study App')}</b>
              <small>{t('של דוקטור מים מלמד', 'of Dr. Meme Melamed')}</small>
            </span>
          </Link>
          <div className="spacer" />
          <SyncDot />
          <Link to="/search" className="icon-btn hide-wide" aria-label={t('חיפוש', 'Search')}>
            <Icon.search />
          </Link>
          <button className="icon-btn" onClick={() => setLang(lang === 'en' ? 'he' : 'en')} aria-label={lang === 'en' ? 'לעבור לעברית' : 'Switch to English'}>
            {lang === 'en' ? 'עב' : 'EN'}
          </button>
          <button className="icon-btn" onClick={() => setTheme(effectiveTheme(theme) === 'dark' ? 'light' : 'dark')} aria-label={t('מצב תצוגה', 'Display mode')}>
            {effectiveTheme(theme) === 'dark' ? <Icon.sun /> : <Icon.moon />}
          </button>
          <Link to="/settings" className="icon-btn" aria-label={t('הגדרות, סנכרון וגיבוי', 'Settings, sync and backup')}>
            <Icon.gear />
          </Link>
        </div>
        <nav className="topnav" aria-label={t('ניווט', 'Navigation')}>
          <Bubble selector=".topnav-it" active={topActive} className="topnav-bubble" />
          {nav.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'topnav-it' + (isActive ? ' on' : '')}>
              {n.label}
              {n.n ? <span className="nb">{n.n}</span> : null}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="main">
        {/* the new page shows at once (it never waits for the old one to leave, so a page can't get stuck),
            and slides or fades in, app style */}
        <motion.div key={pageKey(loc.pathname)} className="page-move" custom={move} variants={pageV} initial="enter" animate="center">
          <ScreenGuard reset={loc.pathname} t={t}>
            <Outlet />
          </ScreenGuard>
        </motion.div>
      </main>

      <footer className="foot">
        <span>{t('גרסה', 'Version')} {APP_VERSION} · {APP_DATE}</span>
      </footer>

      <nav className="bottomnav" aria-label={t('ניווט', 'Navigation')}>
        <Bubble selector=".bn-ic" active={bottomActive} className="bn-bubble" />
        {bottom.map(n => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'bn-it' + (isActive ? ' on' : '')}>
            <span className="bn-ic">
              <n.icon />
              {n.n ? <span className="nb">{n.n}</span> : null}
            </span>
            <span className="bn-l">{n.label}</span>
          </NavLink>
        ))}
        <button className={'bn-it' + (more ? ' on' : '')} onClick={() => setMore(m => !m)} aria-expanded={more}>
          <span className="bn-ic">
            <Icon.more />
            {badges.wrong ? <span className="nb dot" /> : null}
          </span>
          <span className="bn-l">{t('עוד', 'More')}</span>
        </button>
      </nav>
      <AnimatePresence>
        {more && (
          <>
            <motion.div className="sheet-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)} />
            <motion.div
              className="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.7 }}
              onDragEnd={(_, i) => (i.offset.y > 70 || i.velocity.y > 450) && setMore(false)}
            >
              {[...rest, { to: '/search', label: t('חיפוש', 'Search'), icon: Icon.search }, { to: '/settings', label: t('הגדרות, סנכרון וגיבוי', 'Settings, sync & backup'), icon: Icon.gear }].map((n, i) => (
                <motion.div key={n.to} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.04 + i * 0.035, type: 'spring', stiffness: 420, damping: 30 }}>
                  <Link to={n.to} className={'sheet-it' + (at(n.to) ? ' on' : '')} draggable={false}>
                    <span className="sheet-ic">
                      <n.icon />
                    </span>
                    <span>{n.label}</span>
                    {'n' in n && n.n ? <span className="nb">{n.n}</span> : null}
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <Buddy />
      <JourneyPopups />
      <Toaster />
    </>
  );
}
