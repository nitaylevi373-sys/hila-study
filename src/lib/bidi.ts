/* Keeps every English/number phrase inside Hebrew text in left-to-right order, even when the phrase
   is split across tags like <b>, <sub> or <sup>. Ported as-is from the old app (isolate()).
   It runs on a detached copy of the HTML, so React never sees the DOM being changed. */

const HEB = /[֐-׿]/;
const RUN_START = /[A-Za-z0-9Δ(\[−+~≈½]/;
const RUN_END = /[A-Za-z0-9)\]%°⁰-⁹₀-₉⁺⁻²³½]/;
const INLINE = new Set(['B', 'I', 'STRONG', 'EM', 'SUB', 'SUP', 'SPAN', 'CODE', 'SMALL', 'U', 'MARK']);

type Unit = { k: string; node: ChildNode; off: number; ch?: string };

export function isolate(root: Element) {
  if (!root || root.nodeType !== 1) return;
  if (root.matches('.formula,.iso,svg,script,style')) return;
  if (!HEB.test(root.textContent || '')) {
    /* an English-only block inside Hebrew text is shown left-to-right, so a Hebrew-style arrow must point right */
    if (!INLINE.has(root.tagName) && root.closest('.summary') && (root.textContent || '').includes('←')) {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let tn: Node | null;
      while ((tn = tw.nextNode())) tn.nodeValue = (tn.nodeValue || '').replace(/←/g, '→');
    }
    return;
  }
  const units: Unit[] = [];
  for (const c of Array.from(root.childNodes)) {
    if (c.nodeType === 3) {
      const v = c.nodeValue || '';
      for (let i = 0; i < v.length; i++) {
        const ch = v[i];
        const brk = (ch === ' ' || ch === '\n') && /[.;:]/.test(v[i - 1] || '');
        units.push({ k: HEB.test(ch) || brk ? 'H' : (RUN_START.test(ch) ? 'S' : '') + (RUN_END.test(ch) ? 'E' : '') || 'N', node: c, off: i, ch });
      }
    } else if (c.nodeType === 1) {
      const el = c as Element;
      const t = el.textContent || '';
      if (INLINE.has(el.tagName) && !HEB.test(t) && !el.matches('.iso')) {
        units.push({ k: /[A-Za-z0-9]/.test(t) ? 'SE' : 'N', node: c, off: -1 });
      } else {
        isolate(el);
        units.push({ k: 'H', node: c, off: -1 });
      }
    }
  }
  const groups: [Unit, Unit][] = [];
  let i = 0;
  while (i < units.length) {
    if (units[i].k === 'H') { i++; continue; }
    let j = i;
    while (j < units.length && units[j].k !== 'H') j++;
    let a = i;
    while (a < j && !units[a].k.includes('S')) a++;
    let b = j - 1;
    while (b >= a && !units[b].k.includes('E')) b--;
    const ch = (u: Unit) => (u.off >= 0 ? u.ch : '');
    // drop a bracket whose partner sits outside the phrase (in the Hebrew text)
    let opens: number[] = [];
    for (let k = a; k <= b; k++) {
      const c = ch(units[k]);
      if (c === '(' || c === '[') opens.push(k);
      else if (c === ')' || c === ']') {
        if (opens.length) opens.pop();
        else {
          a = k + 1;
          while (a <= b && !units[a].k.includes('S')) a++;
          k = a - 1;
        }
      }
    }
    opens = opens.filter(k => k >= a);
    if (opens.length) {
      b = opens[0] - 1;
      while (b >= a && !units[b].k.includes('E')) b--;
    }
    if (a <= b) groups.push([units[a], units[b]]);
    i = j;
  }
  for (let g = groups.length - 1; g >= 0; g--) {
    const [st, en] = groups[g];
    let sNode = st.node as ChildNode;
    let eNode = en.node as ChildNode;
    if (en.off >= 0 && en.off + 1 < (eNode.nodeValue || '').length) (eNode as Text).splitText(en.off + 1);
    if (st.off > 0) {
      const nn = (sNode as Text).splitText(st.off);
      if (eNode === sNode) eNode = nn;
      sNode = nn;
    }
    const sp = document.createElement('span');
    sp.className = 'iso';
    sp.dir = 'ltr';
    root.insertBefore(sp, sNode);
    let cur: ChildNode | null = sNode;
    while (cur) {
      const nx: ChildNode | null = cur.nextSibling;
      sp.appendChild(cur);
      if (cur === eNode) break;
      cur = nx;
    }
    /* this run is shown left-to-right, so a Hebrew-style arrow ("leads to") must point right */
    const tw = document.createTreeWalker(sp, NodeFilter.SHOW_TEXT);
    let tn: Node | null;
    while ((tn = tw.nextNode())) if ((tn.nodeValue || '').includes('←')) tn.nodeValue = (tn.nodeValue || '').replace(/←/g, '→');
  }
}

export const escapeHtml = (s: string) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** plain text with line breaks, as HTML */
export const textHtml = (s: string) => escapeHtml(s).replace(/\n/g, '<br>');

const cache = new Map<string, string>();
/** returns the HTML with English runs wrapped for correct order (Hebrew mode only) */
export function isolatedHtml(html: string, opts: { summary?: boolean } = {}) {
  const key = (opts.summary ? 's|' : 'p|') + html;
  const hit = cache.get(key);
  if (hit != null) return hit;
  const wrap = document.createElement('div');
  if (opts.summary) wrap.className = 'summary';
  wrap.innerHTML = html;
  isolate(wrap);
  const out = wrap.innerHTML;
  if (cache.size > 3000) cache.clear();
  cache.set(key, out);
  return out;
}
