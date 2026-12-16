import { usePrefs, type Lang } from '../state/stores';

/** current language */
export const useLang = (): Lang => usePrefs(s => s.lang);

/** `const t = useT(); t('סיכום', 'Summary')` — every interface text is written in both languages next to each other */
export function useT() {
  const lang = useLang();
  return (he: string, en: string) => (lang === 'en' ? en : he);
}

export const tr = (lang: Lang, he: string, en: string) => (lang === 'en' ? en : he);

/** a date as d.m (the way Hila writes dates) */
export const dm = (d: Date) => `${d.getDate()}.${d.getMonth() + 1}`;
