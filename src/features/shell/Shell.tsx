import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useContent } from '../../content';
import { useT } from '../../lib/i18n';
import { srsDue, wrongIds } from '../../lib/learning';
import { effectiveTheme, progress, srs, usePrefs } from '../../state/stores';
import { ArtDefs, Dog, Icon, Lily } from '../../ui/Art';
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

export function Shell() {
  const t = useT();
  const loc = useLocation();
  const { lang, theme, setLang, setTheme } = usePrefs();
  const badges = useBadges();
  const [more, setMore] = useState(false);

  useEffect(() => {
    setMore(false);
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);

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
          {nav.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => 'topnav-it' + (isActive ? ' on' : '')}>
              {n.label}
              {n.n ? <span className="nb">{n.n}</span> : null}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="main">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={loc.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="foot">
        <span>{t('גרסה', 'Version')} {APP_VERSION} · {APP_DATE}</span>
      </footer>

      <nav className="bottomnav" aria-label={t('ניווט', 'Navigation')}>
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
            <motion.div className="sheet" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}>
              {[...rest, { to: '/search', label: t('חיפוש', 'Search'), icon: Icon.search }, { to: '/settings', label: t('הגדרות, סנכרון וגיבוי', 'Settings, sync & backup'), icon: Icon.gear }].map(n => (
                <Link key={n.to} to={n.to} className="sheet-it">
                  <span className="sheet-ic">
                    <n.icon />
                  </span>
                  <span>{n.label}</span>
                  {'n' in n && n.n ? <span className="nb">{n.n}</span> : null}
                </Link>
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
