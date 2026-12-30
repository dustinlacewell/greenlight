/**
 * A window over whatever page is open. Its regions: at the top its name and Close; at the side what one can choose from (on a
 * phone a line under the top); the rest belongs to what is chosen.
 */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Act } from '../console/Act.tsx';
import './window.css';

interface Props { name: string; /** what the choices at the side are called */ choices: string; side: ReactNode; className?: string; onClose: () => void; children: ReactNode }
export function Window({ name, choices, side, className = '', onClose, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    // The window has the focus and none of its keys: Enter pressed twice must not switch anything.
    dialog.focus({ preventScroll: true });
    // Closed before it goes, it gives the focus back to where it was.
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={`window ${className}`} aria-label={name} tabIndex={-1} data-hold
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onPointerDown={(e) => { if (e.target === box.current) onClose(); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}>
      <div className="window-in">
        <header className="window-top"><h2>{name}</h2><Act sign="no" title="Close (Esc)" aria-label="Close" onClick={onClose} /></header>
        <nav className="window-side" aria-label={choices}>{side}</nav>
        {children}
      </div>
    </dialog>
  );
}
