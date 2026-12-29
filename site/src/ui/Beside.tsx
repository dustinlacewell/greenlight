/** What is opened from a list and stands beside it: the list gives it room and stays. On a phone it takes the whole page. Esc closes it. */
import { useEffect, type ReactNode } from 'react';
import { Link } from './Link.tsx';
import { go } from '../route.ts';
import '../styles/column.css';

interface Props { name: string; /** the address without it */ close: string; children: ReactNode }

export function Beside({ name, close, children }: Props) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.lightbox, .help, .thing') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      e.stopImmediatePropagation();
      go(close);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [close]);
  return (
    <section className="beside" aria-label={name}>
      <header><h2>{name}</h2><Link to={close} className="beside-shut" aria-label="Close" title="Close (Esc)">×</Link></header>
      <div className="beside-body">{children}</div>
    </section>
  );
}
