/** "?" shows the keys over the page; "?", Esc or a click puts them away. */
import { useEffect, useState } from 'react';
import { PLACES } from '../desk/places.ts';

const KEYS = [[`Shift 1 to ${PLACES.length}`, 'The places'], ['j  k', 'Next shot, earlier shot'], ['← →', 'Other versions'], ['1 to 4', 'On a choice: the mark'], ['space', 'Play'], ['f', 'Whole screen'], ['h', 'Love it, or take it back'],
  ['n', 'Write a note'], ['r', 'Show us something'], ['Esc', 'One level up'], ['Ctrl+Z', 'Take back']];

/** `keys`: of a page that has its own. */
export function KeySheet({ keys = KEYS }: { keys?: string[][] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === '?') setOpen((was) => !was);
      else if (open) {
        // While the keys are up, a key puts them away and does nothing else.
        e.stopImmediatePropagation();
        e.preventDefault();
        if (e.key === 'Escape') setOpen(false);
      }
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [open]);
  if (!open) return null;
  return (
    <div className="keys" role="dialog" aria-label="Keys" onClick={() => setOpen(false)}>
      <dl>{keys.map(([key, what]) => [<dt key={key}>{key}</dt>, <dd key={what}>{what}</dd>])}</dl>
    </div>
  );
}
