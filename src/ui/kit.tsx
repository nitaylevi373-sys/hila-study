import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { create } from 'zustand';
import { useT } from '../lib/i18n';
import { Icon } from './Art';
import { Bubble } from './Bubble';

/** back link + title + small subtitle */
export function PageHead({ title, sub, subEn, back, backLabel, children }: { title: ReactNode; sub?: ReactNode; subEn?: boolean; back?: string | (() => void); backLabel?: string; children?: ReactNode }) {
  const nav = useNavigate();
  const t = useT();
  return (
    <header className="page-head">
      {back !== undefined && (
        <button className="back" onClick={() => (typeof back === 'function' ? back() : nav(back))}>
          <Icon.back />
          {backLabel || t('חזרה', 'Back')}
        </button>
      )}
      <h1>{title}</h1>
      {sub && <p className={'sub' + (subEn ? ' en' : '')}>{sub}</p>}
      {children}
    </header>
  );
}

export function Bar({ value, tone, className }: { value: number; tone?: string; className?: string }) {
  return (
    <div className={'bar ' + (className || '')} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: tone ? `var(--${tone})` : undefined }} />
    </div>
  );
}

/** a small mastery ring */
export function Ring({ value, size = 40, tone = 'rose', label }: { value: number; size?: number; tone?: string; label?: ReactNode }) {
  const r = 16, c = 2 * Math.PI * r;
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--paper-2)" strokeWidth="4" />
        <circle cx="20" cy="20" r={r} fill="none" stroke={`var(--${tone})`} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(100, value)) / 100)} transform="rotate(-90 20 20)" style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      {label != null && <b>{label}</b>}
    </span>
  );
}

/** segmented tabs with a sliding background */
export function Tabs<K extends string>({ value, items, onChange, id }: { value: K; items: { key: K; label: ReactNode }[]; onChange: (k: K) => void; id: string }) {
  return (
    <div className="tabs" role="tablist" data-tabs={id}>
      <Bubble selector=".tab" active={items.findIndex(it => it.key === value)} className="tab-bg" />
      {items.map(it => (
        <button key={it.key} role="tab" aria-selected={value === it.key} className={'tab' + (value === it.key ? ' on' : '')} onClick={() => onChange(it.key)}>
          <span>{it.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={e => e.target === e.currentTarget && onClose()}>
          <motion.div className="modal" role="dialog" aria-modal="true" initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 32 }}>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- toast ---------- */
const useToastStore = create<{ msg: string | null; n: number }>(() => ({ msg: null, n: 0 }));
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string, ms = 2600) {
  useToastStore.setState(s => ({ msg, n: s.n + 1 }));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => useToastStore.setState({ msg: null }), ms);
}
export function Toaster() {
  const { msg, n } = useToastStore();
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={n} className="toast" role="status" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- petals: the celebration of the old app ---------- */
export function petals(n: number) {
  if (typeof document === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'petal';
    p.style.left = Math.random() * 100 + 'vw';
    p.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
    p.style.animationDelay = Math.random() * 0.8 + 's';
    p.style.scale = String(0.6 + Math.random() * 0.8);
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 6000);
  }
}

/** a button that needs a second press to confirm (like the old reset button) */
export function ConfirmButton({ children, confirm, onConfirm, className = 'btn' }: { children: ReactNode; confirm: ReactNode; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const h = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(h);
  }, [armed]);
  return (
    <button
      className={className + (armed ? ' bad' : '')}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirm : children}
    </button>
  );
}

export const LETTERS = ['A', 'B', 'C', 'D', 'E'];
