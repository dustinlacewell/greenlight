/** The key H for the piece that is open or being judged, and the one sentence when a heart could not be saved. */
import { useEffect } from 'react';
import { say, useUnsaved } from './store.ts';

/** Of several options the chosen one's; in what is opened, not the page under it. */
function mainHeart(): HTMLElement | null {
  if (document.querySelector('.help, .keys')) return null;
  const within = document.querySelector('.opened') ?? document.getElementById('root');
  return within?.querySelector<HTMLElement>('.option.on .heart[data-main]') ?? within?.querySelector<HTMLElement>('.heart[data-main]') ?? null;
}

export function HeartKey() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'h' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      mainHeart()?.click();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, []);
  const unsaved = useUnsaved();
  return unsaved ? <div className="toast heart-unsaved" role="status" onClick={() => say('')}>{unsaved}</div> : null;
}
