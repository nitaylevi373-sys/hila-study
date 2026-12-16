import { animate, motion, useMotionValue } from 'motion/react';
import { useEffect, useLayoutEffect, useRef } from 'react';

/* The "bubble" behind the selected button (bottom bar, top bar, tabs).
   When the selection moves, the edge in front runs ahead and the edge behind catches up,
   so the bubble stretches a little (and flattens) like a drop of liquid, then settles on the new button.
   It is measured from the real buttons, so it works in Hebrew and English, and in scrolling rows. */

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAD = { type: 'spring', stiffness: 560, damping: 40, mass: 0.9 } as const;
const TRAIL = { type: 'spring', stiffness: 230, damping: 26, mass: 1 } as const;

export function Bubble({
  selector,
  active,
  className,
}: {
  selector: string; //  how to find the buttons inside the row (the bubble's parent, which must be positioned)
  active: number; //                           index of the selected button, -1 = none (the bubble hides)
  className?: string;
}) {
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const top = useMotionValue(0);
  const h = useMotionValue(0);
  const shown = useMotionValue(0);
  const base = useRef(1); // width of the selected button, to know how stretched the bubble is
  const placed = useRef(false);
  const self = useRef<HTMLSpanElement>(null);

  const width = useMotionValue(0);
  const scaleX = useMotionValue(0.55);
  const scaleY = useMotionValue(0.55);
  // width and shape follow the two edges (kept by hand: derived values lost their link in React's dev double-run)
  useEffect(() => {
    const update = () => {
      const w = Math.max(0, r.get() - l.get());
      const stretch = w / base.current;
      const grow = 0.55 + 0.45 * shown.get(); // appearing → grows from small
      width.set(w);
      scaleX.set(grow);
      scaleY.set((stretch > 1 ? Math.max(0.7, 1 - (stretch - 1) * 0.22) : 1) * grow); // stretched → a bit flatter, like a drop
    };
    update();
    const offs = [l.on('change', update), r.on('change', update), shown.on('change', update)];
    return () => offs.forEach(off => off());
  }, [l, r, shown, width, scaleX, scaleY]);

  useLayoutEffect(() => {
    // the row is the bubble's own parent (its ref is ready before this runs; the row's ref may not be yet)
    const box = self.current?.parentElement;
    if (!box) return;
    const place = (instant: boolean) => {
      const el = box.querySelectorAll<HTMLElement>(selector)[active];
      if (!el) {
        animate(shown, 0, { duration: reduced() ? 0 : 0.16 });
        placed.current = false;
        return;
      }
      const cb = box.getBoundingClientRect();
      const eb = el.getBoundingClientRect();
      const L = eb.left - cb.left - box.clientLeft + box.scrollLeft;
      const T = eb.top - cb.top - box.clientTop + box.scrollTop;
      base.current = eb.width || 1;
      if (instant || !placed.current || reduced()) {
        l.set(L);
        r.set(L + eb.width);
        top.set(T);
        h.set(eb.height);
        if (shown.get() < 1) animate(shown, 1, instant || reduced() ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 22 });
        placed.current = true;
        return;
      }
      const forward = L + eb.width > r.get(); // moving towards the right edge of the screen
      animate(r, L + eb.width, forward ? LEAD : TRAIL);
      animate(l, L, forward ? TRAIL : LEAD);
      animate(top, T, LEAD);
      animate(h, eb.height, LEAD);
      if (shown.get() < 1) animate(shown, 1, { type: 'spring', stiffness: 420, damping: 22 });
    };
    place(false);
    // keep it on its button when sizes change (rotation, language switch, fonts loading);
    // the observer also reports once right away, which must not cut the slide short
    let first = true;
    const ro = new ResizeObserver(() => {
      if (first) first = false;
      else place(true);
    });
    ro.observe(box);
    box.querySelectorAll<HTMLElement>(selector).forEach(e => ro.observe(e));
    return () => ro.disconnect();
  }, [active, selector, l, r, top, h, shown]);

  return <motion.span ref={self} aria-hidden className={'bubble ' + (className || '')} style={{ left: l, top, width, height: h, scaleX, scaleY, opacity: shown }} />;
}
