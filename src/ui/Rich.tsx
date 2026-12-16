import { useMemo, type ElementType, type HTMLAttributes } from 'react';
import { isolatedHtml, textHtml } from '../lib/bidi';
import { useLang } from '../lib/i18n';

type Props = HTMLAttributes<HTMLElement> & { as?: ElementType; summary?: boolean };

/** renders trusted content HTML (from src/content) with Hebrew/English order fixed */
export function Rich({ html, as: Tag = 'div', summary, ...rest }: Props & { html: string }) {
  const lang = useLang();
  const out = useMemo(() => (lang === 'en' ? html : isolatedHtml(html, { summary })), [html, lang, summary]);
  return <Tag {...rest} dangerouslySetInnerHTML={{ __html: out }} />;
}

/** renders plain text (line breaks kept) with Hebrew/English order fixed */
export function Txt({ text, as: Tag = 'span', ...rest }: Props & { text: string }) {
  const lang = useLang();
  const out = useMemo(() => (lang === 'en' ? textHtml(text) : isolatedHtml(textHtml(text))), [text, lang]);
  return <Tag {...rest} dangerouslySetInnerHTML={{ __html: out }} />;
}
