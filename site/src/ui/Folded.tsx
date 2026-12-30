import { useState, type ReactNode } from 'react';

/** A page folded to its first lines. `holds`: what is looked for lies in it, and it opens by itself. */
export function Folded({ title, note, peek, holds = false, children }: { title: string; note?: string; peek?: string; holds?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(holds);
  const [held, setHeld] = useState(holds);
  // At once, so that whoever looks for what lies in it finds it there.
  if (holds !== held) { setHeld(holds); if (holds) setOpen(true); }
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
