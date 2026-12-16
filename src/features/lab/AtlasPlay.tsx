/* "Where is it?": find the parts of a diagram. Intro → (study mode) → quiz → results.
   The diagram SVG comes from the content as markup; labels and highlights are drawn on it directly
   (labels need getBBox), and each phase re-mounts the SVG (key) so React and these changes never clash. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from 'react';
import type { AtlasGame, Diagram } from '../../content';
import { useT } from '../../lib/i18n';
import { shuffle } from '../../lib/learning';
import { games } from '../../state/stores';
import { Txt } from '../../ui/Rich';
import { Feedback, LabHead, LabProgress, LabResults, LT, Part, bestKey, finishGame, useLabText } from './common';

const NS = 'http://www.w3.org/2000/svg';
const sel = (k: string) => `[data-p="${CSS.escape(k)}"]`;

/** writes a part's name on the diagram, with a pointer line if the part has one (atlasLabel in the old app) */
function drawLabel(svg: SVGSVGElement, V: Diagram, k: string) {
  const p = V.parts[k];
  const l = p?.l;
  if (!l) return;
  const g = svg.querySelector('.lbls');
  if (!g || g.querySelector(`[data-l="${CSS.escape(k)}"]`)) return;
  const x = Number(l[0]), y = Number(l[1]);
  const tx = document.createElementNS(NS, 'text');
  tx.setAttribute('x', String(x));
  tx.setAttribute('y', String(y));
  tx.setAttribute('text-anchor', String(l[4] || 'middle'));
  tx.setAttribute('data-l', k);
  tx.textContent = p.n;
  g.append(tx);
  if (l.length >= 4 && (l[2] || l[3])) {
    const lx = Number(l[2]), ly = Number(l[3]);
    let b: { x: number; y: number; width: number; height: number };
    try {
      b = tx.getBBox();
    } catch {
      b = { x, y: y - 10, width: 0, height: 12 };
    }
    const x1 = Math.max(b.x + 2, Math.min(b.x + b.width - 2, lx));
    const y1 = ly > b.y + b.height ? b.y + b.height + 1 : ly < b.y ? b.y - 1 : y + 3;
    const ln = document.createElementNS(NS, 'line');
    ln.setAttribute('x1', String(x1));
    ln.setAttribute('y1', String(y1));
    ln.setAttribute('x2', String(lx));
    ln.setAttribute('y2', String(ly));
    g.insertBefore(ln, g.firstChild);
  }
}

/** which part was tapped: its key and the keys it also counts for (data-a) */
function hitPart(target: EventTarget) {
  const g = (target as Element).closest?.('[data-p]') as SVGElement | null;
  if (!g) return null;
  return { p: g.dataset.p || '', also: (g.dataset.a || '').split(' ') };
}

/** a short glow on the tapped part: sage when right, berry when wrong */
function flash(svg: SVGSVGElement, selector: string, cls: 'hit-ok' | 'hit-no') {
  svg.querySelectorAll(selector).forEach(n => {
    n.classList.remove(cls);
    void n.getBoundingClientRect();
    n.classList.add(cls);
    setTimeout(() => n.classList.remove(cls), 900);
  });
}

function DiagramSvg({ V, svgRef, onPick, labels }: { V: Diagram; svgRef?: RefObject<SVGSVGElement | null>; onPick?: (h: { p: string; also: string[] }, svg: SVGSVGElement) => void; labels?: string[] }) {
  const t = useT();
  const own = useRef<SVGSVGElement | null>(null);
  const ref = svgRef || own;
  const html = useMemo(() => V.body + '<g class="lbls"></g>', [V]);
  useLayoutEffect(() => {
    const svg = ref.current;
    if (svg && labels) labels.forEach(k => drawLabel(svg, V, k));
    /* labels are drawn once when this SVG mounts; later ones are added by the game */
  }, []);
  const click = (e: MouseEvent<SVGSVGElement>) => {
    const h = hitPart(e.target);
    if (h && onPick) onPick(h, e.currentTarget);
  };
  return <svg ref={ref} className="lab-svg" viewBox={V.vb} role="img" aria-label={t('שרטוט', 'Diagram')} onClick={click} dangerouslySetInnerHTML={{ __html: html }} />;
}

type Fb = { t: 'ok'; k: string } | { t: 'no'; p: string; tries: number } | { t: 'show'; k: string } | null;

export function AtlasPlay({ atlas, V, topicId, idx, onAgain, onAll }: { atlas: AtlasGame; V: Diagram; topicId: string; idx: number; onAgain: () => void; onAll: () => void }) {
  const t = useT();
  const L = useLabText();
  const ask = useMemo(() => (atlas.ask || Object.keys(V.parts)).filter(k => V.parts[k]), [atlas, V]);
  const hint = (k: string) => atlas.h?.[k] || V.parts[k]?.h || '';
  const best = games.use(g => g.best[bestKey(topicId, 'atlas', idx)]);

  const [phase, setPhase] = useState<'intro' | 'study' | 'quiz' | 'done'>('intro');
  const [run, setRun] = useState(0); // a new quiz = a new SVG
  const [picked, setPicked] = useState<string | null>(null); // study mode

  /* quiz state */
  const [order, setOrder] = useState<string[]>([]);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [tries, setTries] = useState(0);
  const [miss, setMiss] = useState<string[]>([]);
  const [fb, setFb] = useState<Fb>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const side = useRef<HTMLDivElement>(null);

  /* on a phone the answer appears under the diagram: bring the "next" button into view */
  useEffect(() => {
    if (fb?.t !== 'ok' && fb?.t !== 'show') return;
    const el = side.current;
    if (el && el.getBoundingClientRect().bottom > innerHeight) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [fb]);

  const startQuiz = () => {
    setOrder(shuffle(ask));
    setI(0);
    setScore(0);
    setTries(0);
    setMiss([]);
    setFb(null);
    setRun(r => r + 1);
    setPhase('quiz');
  };
  const study = () => {
    setPicked(null);
    setPhase('study');
  };

  const title = (extra?: string) => <Txt as="div" className="lab-q" dir="auto" text={L(atlas.t) + (extra || '')} />;

  if (phase === 'done')
    return (
      <LabResults
        score={score}
        n={order.length}
        onAgain={onAgain}
        onAll={onAll}
        review={
          miss.length > 0 &&
          miss.map(k => (
            <div className="lab-review-item ltr" dir="ltr" key={k}>
              {V.parts[k].n}
            </div>
          ))
        }
      />
    );

  if (phase === 'intro')
    return (
      <section className="panel lab-play">
        {title()}
        <p className="lab-hint">
          {best == null
            ? t(`${ask.length} חלקים לזהות.`, `${ask.length} parts to identify.`)
            : t(`${ask.length} חלקים לזהות. השיא שלך: ${best}%.`, `${ask.length} parts to identify. Your best: ${best}%.`)}
        </p>
        <div className="btn-row lab-start">
          <button className="btn primary" onClick={startQuiz} autoFocus>
            {t('מבחן: איפה זה? ←', 'Quiz: where is it? →')}
          </button>
          <button className="btn" onClick={study}>
            {t('קודם ללמוד את השרטוט', 'Study the diagram first')}
          </button>
        </div>
        <div className="lab-intro-svg">
          <DiagramSvg key="intro" V={V} />
        </div>
      </section>
    );

  if (phase === 'study') {
    const pickStudy = (h: { p: string }, el: SVGSVGElement) => {
      el.querySelectorAll('.sel').forEach(n => n.classList.remove('sel'));
      el.querySelectorAll(sel(h.p)).forEach(n => n.classList.add('sel'));
      setPicked(h.p);
    };
    const part = picked ? V.parts[picked] : null;
    return (
      <section className="panel lab-play">
        {title(t(' · מצב לימוד', ' · study mode'))}
        <p className="lab-hint">{t('לחצי על כל חלק כדי לקרוא עליו.', 'Tap each part to read about it.')}</p>
        <div className="lab-atlas">
          <DiagramSvg key="study" V={V} labels={ask} onPick={pickStudy} />
          <div className="lab-side" aria-live="polite">
            {part && picked ? (
              <Feedback tone="ok" key={picked}>
                <b className="lab-part">
                  <Part n={part.n} />
                </b>
                <LT as="div" className="lab-fb-t" s={hint(picked)} />
              </Feedback>
            ) : (
              <Feedback tone="idle">{t('בחרי חלק בשרטוט', 'Choose a part of the diagram')}</Feedback>
            )}
          </div>
        </div>
        <div className="btn-row">
          <button className="btn primary" onClick={startQuiz}>
            {t('אני מוכנה למבחן ←', 'I’m ready for the quiz →')}
          </button>
        </div>
      </section>
    );
  }

  /* ----- quiz ----- */
  const n = order.length;
  const k = order[i];
  if (!k || !V.parts[k]) return null;
  const last = i === n - 1;
  const wait = fb?.t === 'ok' || fb?.t === 'show';

  const pickQuiz = (h: { p: string; also: string[] }, el: SVGSVGElement) => {
    if (i >= n || wait) return;
    if (h.p === k || h.also.includes(k)) {
      if (tries === 0) setScore(s => s + 1);
      flash(el, sel(h.p), 'hit-ok');
      drawLabel(el, V, k);
      setFb({ t: 'ok', k });
      requestAnimationFrame(() => nextBtn.current?.focus({ preventScroll: true }));
    } else {
      if (tries === 0) setMiss(m => [...m, k]);
      flash(el, sel(h.p), 'hit-no');
      setTries(tries + 1);
      setFb({ t: 'no', p: h.p, tries: tries + 1 });
    }
  };
  const showMe = () => {
    const el = svg.current;
    if (el) {
      const target = el.querySelectorAll(sel(k)).length ? sel(k) : `[data-a~="${CSS.escape(k)}"]`;
      el.querySelectorAll(target).forEach(x => x.classList.add('sel'));
      drawLabel(el, V, k);
    }
    setFb({ t: 'show', k });
    requestAnimationFrame(() => nextBtn.current?.focus({ preventScroll: true }));
  };
  const next = () => {
    svg.current?.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
    if (last) {
      finishGame(topicId, 'atlas', idx, score, n);
      setPhase('done');
      return;
    }
    setI(i + 1);
    setTries(0);
    setFb(null);
  };
  const nextLabel = last ? t('לתוצאה ←', 'To result →') : t('הבא ←', 'Next →');

  return (
    <section className="panel lab-play">
      <LabHead left={t(`חלק ${i + 1} מתוך ${n}`, `Part ${i + 1} of ${n}`)} right={t(`נכונות: ${score}`, `Correct: ${score}`)} />
      <LabProgress i={i} n={n} />
      <div className="lab-q lab-ask">
        {t('לחצי על:', 'Tap:')} <Part className="lab-target" n={V.parts[k].n} />
      </div>
      <div className="lab-atlas">
        <DiagramSvg key={'quiz' + run} V={V} svgRef={svg} onPick={pickQuiz} />
        <div className="lab-side" ref={side} aria-live="polite">
          {fb?.t === 'ok' && (
            <>
              <Feedback tone="ok" key={'ok' + i}>
                <b>
                  {t('נכון!', 'Correct!')} <Part n={V.parts[k].n} />
                </b>
                <LT as="div" className="lab-fb-t" s={hint(k)} />
              </Feedback>
              <div className="btn-row">
                <button className="btn primary" ref={nextBtn} onClick={next}>
                  {nextLabel}
                </button>
              </div>
            </>
          )}
          {fb?.t === 'no' && (
            <Feedback tone="no" key={'no' + i + ':' + fb.tries}>
              <b>
                {t('זה ה-', 'That’s the ')}
                <Part n={V.parts[fb.p]?.n || fb.p} />
                {t('. נסי שוב.', '. Try again.')}
              </b>
              {fb.tries >= 2 && (
                <div className="lab-fb-t">
                  {t('רמז: ', 'Hint: ')}
                  <LT s={hint(k)} />
                </div>
              )}
              {fb.tries >= 3 && (
                <div className="btn-row lab-show">
                  <button className="btn small" onClick={showMe}>
                    {t('תראי לי איפה', 'Show me where')}
                  </button>
                </div>
              )}
            </Feedback>
          )}
          {fb?.t === 'show' && (
            <>
              <Feedback tone="no" key={'show' + i}>
                <b>
                  {t('כאן:', 'Here:')} <Part n={V.parts[k].n} />
                </b>
                <LT as="div" className="lab-fb-t" s={hint(k)} />
              </Feedback>
              <div className="btn-row">
                <button className="btn primary" ref={nextBtn} onClick={next}>
                  {nextLabel}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
