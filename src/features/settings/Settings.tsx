import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useT } from '../../lib/i18n';
import { reloadAll } from '../../lib/persisted';
import { allAppKeys, KEY, KEYS, readRaw, storageBlocked, writeRaw } from '../../lib/storage';
import { createSync, formatCode, isValidCode, joinSync, stopSync, syncNow, useSync } from '../../lib/sync';
import { dog, effectiveTheme, progress, ui, usePrefs } from '../../state/stores';
import { ConfirmButton, PageHead, toast } from '../../ui/kit';
import './settings.css';
import { APP_VERSION } from '../../version';

export function Settings() {
  const t = useT();
  return (
    <div className="page read">
      <PageHead back="/" title={t('הגדרות, סנכרון וגיבוי', 'Settings, sync & backup')} />
      <SyncPanel />
      <Display />
      <Backup />
      <Reset />
    </div>
  );
}

function SyncPanel() {
  const t = useT();
  const { code, status, at, error } = useSync();
  const [sp] = useSearchParams();
  const [input, setInput] = useState(sp.get('join') || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const link = code ? `${location.origin}/settings?join=${formatCode(code)}` : '';

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      toast(ok);
    } catch (e) {
      const m = String((e as Error)?.message || e);
      setMsg(
        m === 'unknown code'
          ? t('לא מצאתי התקדמות שמורה עם הקוד הזה. בדקי שהעתקת אותו נכון.', 'No saved progress was found for this code. Check that it was copied correctly.')
          : m === 'bad code'
            ? t('הקוד צריך להיות 16 אותיות ומספרים.', 'The code should be 16 letters and numbers.')
            : t('לא הצלחתי להתחבר לשרת. בדקי את האינטרנט ונסי שוב.', 'Could not reach the server. Check the internet connection and try again.'),
      );
    } finally {
      setBusy(false);
    }
  };
  const copy = async (s: string) => {
    try {
      await navigator.clipboard.writeText(s);
      toast(t('הועתק', 'Copied'));
    } catch {
      /* ignore */
    }
  };

  return (
    <section className="panel">
      <h3>{t('סנכרון בין מכשירים', 'Sync between devices')}</h3>
      {code ? (
        <>
          <p>{t('ההתקדמות נשמרת גם בענן, עם הקוד האישי שלך. כדי לראות אותה בטלפון או במחשב אחר, פתחי שם את הקישור או הקלידי את הקוד.', 'Your progress is also saved online with your personal code. To see it on a phone or another computer, open the link there or type the code.')}</p>
          <div className="code-box">
            <code dir="ltr">{formatCode(code)}</code>
            <button className="btn small" onClick={() => copy(formatCode(code))}>
              {t('העתקת הקוד', 'Copy code')}
            </button>
            <button className="btn small" onClick={() => copy(link)}>
              {t('העתקת קישור', 'Copy link')}
            </button>
          </div>
          <p className="muted small">
            {status === 'syncing'
              ? t('מסנכרן…', 'Syncing…')
              : status === 'offline'
                ? t('אין חיבור לאינטרנט. השינויים יישלחו כשיחזור.', 'No internet. Changes will be sent when it is back.')
                : status === 'error'
                  ? t('הסנכרון האחרון לא הצליח. ננסה שוב אוטומטית.', 'The last sync failed. It will retry automatically.') + (error ? ` (${error})` : '')
                  : at
                    ? t('סונכרן לאחרונה: ', 'Last synced: ') + new Date(at).toLocaleString(document.documentElement.lang === 'en' ? 'en-GB' : 'he-IL', { dateStyle: 'short', timeStyle: 'short' })
                    : ''}
          </p>
          <p className="muted small">{t('הקוד הוא המפתח להתקדמות שלך: לא לשתף אותו עם אחרים.', 'The code is the key to your progress: don’t share it with others.')}</p>
          <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
            <button className="btn" disabled={busy || status === 'syncing'} onClick={() => run(syncNow, t('סונכרן', 'Synced'))}>
              {t('לסנכרן עכשיו', 'Sync now')}
            </button>
            <ConfirmButton className="btn quiet" confirm={t('בטוח? המכשיר הזה יפסיק להסתנכרן', 'Sure? This device stops syncing')} onConfirm={() => { stopSync(); toast(t('הסנכרון כובה במכשיר הזה', 'Sync is off on this device')); }}>
              {t('לכבות סנכרון במכשיר הזה', 'Turn off sync on this device')}
            </ConfirmButton>
          </div>
        </>
      ) : (
        <>
          <p>{t('בלי שם משתמש ובלי סיסמה: יוצרים קוד אישי, וכל מכשיר שמחובר אליו רואה את אותה התקדמות.', 'No username, no password: create a personal code, and every device connected to it sees the same progress.')}</p>
          <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
            <button className="btn primary" disabled={busy} onClick={() => run(createSync, t('נוצר קוד אישי. ההתקדמות נשמרה.', 'Personal code created. Progress saved.'))}>
              {t('ליצור קוד אישי חדש', 'Create a new personal code')}
            </button>
          </div>
          <div className="join">
            <label className="label" htmlFor="join">
              {t('כבר יש לך קוד ממכשיר אחר?', 'Already have a code from another device?')}
            </label>
            <div className="row">
              <input id="join" className="input" dir="ltr" placeholder="XXXX-XXXX-XXXX-XXXX" value={input} onChange={e => setInput(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
              <button className="btn" disabled={busy || !isValidCode(input)} onClick={() => run(() => joinSync(input), t('מחובר! ההתקדמות משני המכשירים אוחדה.', 'Connected! Progress from both devices was combined.'))}>
                {t('להתחבר', 'Connect')}
              </button>
            </div>
            <p className="muted small">{t('ההתקדמות שכבר יש במכשיר הזה לא נמחקת: היא מתאחדת עם מה ששמור בקוד.', 'The progress already on this device is not deleted: it is combined with what is saved under the code.')}</p>
          </div>
        </>
      )}
      {msg && <p className="note no" style={{ marginTop: 12 }}>{msg}</p>}
    </section>
  );
}

function Display() {
  const t = useT();
  const { lang, theme, setLang, setTheme } = usePrefs();
  const D = dog.use(v => v);
  const dogOn = D.mode !== 'off' && !(D.snooze && D.snooze > Date.now());
  const chip = (on: boolean, label: string, f: () => void) => (
    <button className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={f}>
      {label}
    </button>
  );
  return (
    <section className="panel">
      <h3>{t('תצוגה', 'Display')}</h3>
      <span className="label">{t('שפה', 'Language')}</span>
      <div className="chips">
        {chip(lang === 'he', 'עברית', () => setLang('he'))}
        {chip(lang === 'en', 'English', () => setLang('en'))}
      </div>
      <span className="label">{t('מצב תצוגה', 'Display mode')}</span>
      <div className="chips">
        {chip(effectiveTheme(theme) === 'light', t('בהיר', 'Light'), () => setTheme('light'))}
        {chip(effectiveTheme(theme) === 'dark', t('כהה', 'Dark'), () => setTheme('dark'))}
      </div>
      <span className="label">{t('באדי, הכלב השחור', 'Buddy, the black dog')}</span>
      <div className="chips">
        {chip(dogOn, t('מופיע מדי פעם', 'Shows up now and then'), () => dog.update(d => { d.mode = 'on'; d.snooze = 0; }))}
        {chip(!dogOn, t('מוסתר', 'Hidden'), () => dog.update(d => void (d.mode = 'off')))}
      </div>
    </section>
  );
}

function Backup() {
  const t = useT();
  const [pending, setPending] = useState<{ data: Record<string, string>; date: string } | null>(null);
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);

  /* the same file format as the old app (v20+), so old backups still restore */
  const exportFile = () => {
    const o = { app: 'hila-premed', version: APP_VERSION, date: new Date().toISOString(), data: {} as Record<string, string> };
    allAppKeys().forEach(k => {
      if (k === KEYS.sync) return; // the sync code stays on the device
      const v = readRaw(k);
      if (v != null) o.data[k] = v;
    });
    const blob = new Blob([JSON.stringify(o)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hila-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
    ui.update(u => void (u.bk = Date.now()));
    setMsg(t('הגיבוי נשמר בתיקיית ההורדות.', 'Backup saved to your downloads folder.'));
  };
  const pick = (f: File | undefined) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const o = JSON.parse(String(r.result));
        if (!o || o.app !== 'hila-premed' || !o.data || typeof o.data !== 'object') throw 0;
        const d: Record<string, string> = {};
        Object.keys(o.data).forEach(k => {
          if (k.startsWith(KEY) && k !== KEYS.sync && typeof o.data[k] === 'string') d[k] = o.data[k];
        });
        if (!Object.keys(d).length) throw 0;
        setPending({ data: d, date: String(o.date || '').slice(0, 10) });
        setMsg('');
      } catch {
        setPending(null);
        setMsg(t('הקובץ לא נראה כמו גיבוי של האפליקציה.', 'This file does not look like a backup from this app.'));
      }
    };
    r.readAsText(f);
  };
  const apply = () => {
    if (!pending) return;
    Object.entries(pending.data).forEach(([k, v]) => writeRaw(k, v));
    reloadAll();
    const l = pending.data[KEYS.lang];
    if (l === 'en' || l === 'he') usePrefs.getState().setLang(l);
    setPending(null);
    setMsg('');
    toast(t('ההתקדמות שוחזרה מהגיבוי', 'Progress restored from the backup'));
  };

  return (
    <section className="panel">
      <h3>{t('גיבוי לקובץ', 'Backup file')}</h3>
      <p className="muted">{t('קובץ עם כל ההתקדמות, לשמירה בצד. אפשר לשחזר ממנו גם גיבויים מהגרסה הקודמת של האפליקציה.', 'A file with all your progress, to keep aside. Backups from the previous version of the app can be restored too.')}</p>
      <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
        <button className="btn primary" onClick={exportFile}>
          {t('שמירת גיבוי', 'Save backup')}
        </button>
        <button className="btn" onClick={() => file.current?.click()}>
          {t('שחזור מקובץ', 'Restore from file')}
        </button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={e => pick(e.target.files?.[0])} />
      </div>
      {pending && (
        <div className="note warn" style={{ marginTop: 12 }}>
          <p>{t(`הקובץ תקין (${pending.date}). שחזור יחליף את ההתקדמות הנוכחית.`, `The file is valid (${pending.date}). Restoring replaces your current progress.`)}</p>
          <div className="btn-row" style={{ justifyContent: 'flex-start', marginTop: 10 }}>
            <button className="btn primary" onClick={apply}>
              {t('לשחזר', 'Restore')}
            </button>
            <button className="btn quiet" onClick={() => setPending(null)}>
              {t('ביטול', 'Cancel')}
            </button>
          </div>
        </div>
      )}
      {msg && <p className="muted small" style={{ marginTop: 10 }}>{msg}</p>}
      {storageBlocked() && <p className="note no" style={{ marginTop: 12 }}>{t('הדפדפן חוסם שמירה, ולכן ההתקדמות תישמר רק עד סגירת הדף.', 'This browser blocks saving, so progress lasts only until the page is closed.')}</p>}
    </section>
  );
}

function Reset() {
  const t = useT();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const h = setTimeout(() => setDone(false), 3000);
    return () => clearTimeout(h);
  }, [done]);
  return (
    <section className="panel">
      <h3>{t('איפוס התקדמות', 'Reset progress')}</h3>
      <p className="muted">{t('מוחק את הכרטיסיות שסימנת, הציונים והטעויות (כמו כפתור האיפוס הישן). המסע, המשחקים ומבחני הקבלה לא נמחקים.', 'Erases the cards you marked, scores and mistakes (like the old reset button). The journey, games and entrance exams are not erased.')}</p>
      <div className="btn-row" style={{ justifyContent: 'flex-start' }}>
        <ConfirmButton
          className="btn"
          confirm={t('בטוח? לחיצה נוספת תמחק את כל ההתקדמות', 'Sure? Another click erases all progress')}
          onConfirm={() => {
            progress.update(() => ({ cards: {}, best: {}, wrong: {}, answered: 0, correct: 0 }));
            setDone(true);
          }}
        >
          {done ? t('ההתקדמות אופסה', 'Progress was reset') : t('איפוס התקדמות', 'Reset progress')}
        </ConfirmButton>
      </div>
    </section>
  );
}
