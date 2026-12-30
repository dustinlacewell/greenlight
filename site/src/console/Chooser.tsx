/** One of several: a key that says what is chosen, and a slab with the rest that lifts off the desk when it is pressed. */
import { useId, useRef, useState } from 'react';
import { stepIn } from './chooser.ts';
import { Key } from './Key.tsx';
import { standAt } from './slab.ts';

export interface Pick<T extends string> { is: T; words: string }
interface Props<T extends string> { of: readonly Pick<T>[]; chosen: T; onChoose: (is: T) => void; label: string; disabled?: boolean }

export function Chooser<T extends string>({ of, chosen, onChoose, label, disabled }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [key, slab, name] = [useRef<HTMLButtonElement>(null), useRef<HTMLUListElement>(null), useId()];
  const show = () => {
    standAt(slab.current!, key.current!, 34 * of.length);
    setAt(Math.max(0, of.findIndex((o) => o.is === chosen)));
    slab.current!.showPopover();
    slab.current!.focus();
  };
  const take = (i: number) => { slab.current!.hidePopover(); key.current!.focus(); if (of[i] && of[i].is !== chosen) onChoose(of[i].is); };
  return (
    <span className="chooser">
      <Key ref={key} on={open} dark aria-pressed={undefined} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${of.find((o) => o.is === chosen)?.words ?? ''}`} disabled={disabled} onClick={() => (open ? slab.current!.hidePopover() : show())}
        onKeyDown={(e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(); } }}>{of.find((o) => o.is === chosen)?.words}<i className="chooser-sign" /></Key>
      <ul ref={slab} popover="auto" role="listbox" tabIndex={-1} className="slab" aria-label={label} aria-activedescendant={`${name}-${at}`} onToggle={(e) => setOpen(e.newState === 'open')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return take(at); }
          const next = stepIn(e.key, at, of.map((o) => o.words));
          if (next !== undefined) { e.preventDefault(); setAt(next); }
        }}>
        {of.map((o, i) => <li key={o.is} id={`${name}-${i}`} role="option" aria-selected={o.is === chosen} className={i === at ? 'is-at' : ''} onPointerMove={() => setAt(i)} onClick={() => take(i)}>{o.words}</li>)}
      </ul>
    </span>
  );
}
