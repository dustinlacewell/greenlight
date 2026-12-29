/**
 * "?" lays the names over the page itself: the page darkens, each panel keeps its outline and says in one sentence what
 * one does there. The sentences are the panels' own. A click or any key puts it away.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { PLACES } from './places.ts';

const KEYS = [['1 to 4', 'the mark'], ['Enter', 'send'], ['J  K', 'next, earlier'], ['← →', 'other options and versions'], ['Space', 'play'],
  ['F', 'whole screen'], ['H', 'love it, or not'], ['N', 'write'], ['R', 'bring a picture'], [`Shift 1 to ${PLACES.length}`, 'the places'], ['Esc', 'one level up'], ['Ctrl+Z', 'take back']];

interface Box { left: number; top: number; width: number; height: number; name: string; text: string }

/** Each area once: one that holds parts is named by its parts. */
const boxes = (): Box[] => [...document.querySelectorAll<HTMLElement>('.desk [data-help]')].filter((el) => !el.querySelector('[data-help]')).flatMap((el) => {
  const r = el.getBoundingClientRect();
  const top = Math.max(0, r.top);
  const bottom = Math.min(innerHeight - 44, r.bottom);
  if (r.width < 40 || bottom - top < 60) return [];
  return [{ left: r.left, top, width: r.width, height: bottom - top, name: el.querySelector('.panel-name')?.textContent ?? '', text: el.dataset.help! }];
});

/** `keys`: of a page that has its own. */
export function Help({ onClose, keys = KEYS }: { onClose: () => void; keys?: string[][] }) {
  const [shown, setShown] = useState<Box[]>([]);
  useLayoutEffect(() => {
    const measure = () => setShown(boxes());
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key) && e.key !== '?') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [onClose]);
  return (
    <div className="help" role="dialog" aria-label="What is where" onClick={onClose} data-hold>
      {shown.map((b, i) => (
        <div key={i} className="help-box" style={{ left: b.left, top: b.top, width: b.width, height: b.height }}>
          <p><b>{b.name}</b>{b.text}</p>
        </div>
      ))}
      <dl className="help-keys">
        {keys.map(([key, what]) => <div key={key}><dt>{key}</dt><dd>{what}</dd></div>)}
      </dl>
    </div>
  );
}
