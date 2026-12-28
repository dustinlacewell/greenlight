import { useState, type ReactNode } from 'react';

/** A page folded to its first lines. */
export function Folded({ title, note, peek, children }: { title: string; note?: string; peek?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`folded${open ? ' open' : ''}`}>
      <button className="fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{title}</b>{note && <span>{note}</span>}
      </button>
      {!open && peek && <p className="peek" onClick={() => setOpen(true)}>{peek.replace(/[#*`|]/g, '').replace(/\n{2,}/g, '\n').slice(0, 260)}</p>}
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}
