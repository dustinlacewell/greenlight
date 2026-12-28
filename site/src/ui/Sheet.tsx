/** A sheet from the foot of a phone: what one does now and then, out of the way until asked for. */
import { useEffect, type ReactNode } from 'react';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="sheet-back" data-hold onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="from-foot" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button onClick={onClose}>Close</button></header>
        <div>{children}</div>
      </section>
    </div>
  );
}
