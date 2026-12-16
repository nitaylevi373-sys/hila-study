import type { CSSProperties, ReactNode } from 'react';
import { ART_DEFS, JOURNEY_DEFS } from './art-defs';

/** rendered once in the app: the shapes every <Dog>/<Lily> points to */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs dangerouslySetInnerHTML={{ __html: ART_DEFS + JOURNEY_DEFS }} />
    </svg>
  );
}

export type DogName = 'leo' | 'leni' | 'buddy';
const DOG_REF: Record<DogName, string> = { leo: '#dog', leni: '#doggirl', buddy: '#dogblack' };

/** a dachshund: Leo (brown), Leni (with the bow) or Buddy (black). `wear` is extra SVG drawn on top (clothes). */
export function Dog({ name = 'leo', className, style, wear, title }: { name?: DogName; className?: string; style?: CSSProperties; wear?: string; title?: string }) {
  return (
    <svg className={className} style={{ overflow: 'visible', ...style }} viewBox="0 0 170 80" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <use href={DOG_REF[name]} />
      {wear ? <g dangerouslySetInnerHTML={{ __html: wear }} /> : null}
    </svg>
  );
}

export function Lily({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 120 120" aria-hidden="true">
      <use href="#lily" />
    </svg>
  );
}

export function Flower({ kind, className }: { kind: string; className?: string }) {
  if (kind === 'lily') return <Lily className={className} />;
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <use href={`#jf${kind[0].toUpperCase()}${kind.slice(1)}`} />
    </svg>
  );
}

/* ---------- small line icons ---------- */
const I = ({ children, ...p }: { children: ReactNode } & React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
);
export const Icon = {
  back: () => <I><path d="M15 18l-6-6 6-6" /></I>,
  next: () => <I><path d="M9 18l6-6-6-6" /></I>,
  home: () => <I><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /></I>,
  map: () => <I><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></I>,
  exam: () => <I><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></I>,
  review: () => <I><path d="M20 12a8 8 0 1 1-2.3-5.7" /><path d="M20 4v5h-5" /></I>,
  more: () => <I><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></I>,
  moon: () => <I><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></I>,
  sun: () => <I><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></I>,
  gear: () => <I><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></I>,
  search: () => <I><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></I>,
  cards: () => <I><rect x="3" y="6" width="14" height="14" rx="2" /><path d="M7 3h12a2 2 0 0 1 2 2v12" /></I>,
  mistake: () => <I><path d="M4 4l16 16M20 4L4 20" /></I>,
  sigma: () => <I><path d="M18 5H6l6 7-6 7h12" /></I>,
  clock: () => <I><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></I>,
  hospital: () => <I><path d="M12 7v6M9 10h6" /><rect x="4" y="3" width="16" height="18" rx="3" /></I>,
  play: () => <I><path d="M8 5l11 7-11 7z" /></I>,
  sync: () => <I><path d="M4 12a8 8 0 0 1 13.7-5.7L20 8" /><path d="M20 4v4h-4" /><path d="M20 12a8 8 0 0 1-13.7 5.7L4 16" /><path d="M4 20v-4h4" /></I>,
  check: () => <I><path d="M5 12l5 5 9-10" /></I>,
  x: () => <I><path d="M6 6l12 12M18 6L6 18" /></I>,
  chevron: () => <I><path d="M6 9l6 6 6-6" /></I>,
  flag: () => <I><path d="M5 21V4h11l-2 4 2 4H5" /></I>,
  practice: () => <I><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" /></I>,
};
