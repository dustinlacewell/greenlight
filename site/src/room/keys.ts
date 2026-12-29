/** The keys of a page with the large picture. All others, such as the places, are those of the whole site (keys.ts). */
import { useEffect, useRef, type RefObject } from 'react';
import { wholeScreen } from '../screen/Glass.tsx';
import { putAway } from './pen.ts';
import type { Stage } from './stage.ts';

export interface Acts {
  stage: Stage;
  step: (by: 1 | -1) => void;
  whole: () => void;
  /** false where nothing was held */
  letGo: () => boolean;
  write: () => void;
  pen: () => void;
  send: () => void;
  /** what this page does otherwise, by the key */
  own?: Record<string, () => void>;
}

export function roomKeys({ stage, step, whole, letGo, write, pen, send, own }: Acts) {
  const plain: Record<string, () => void> = {
    ' ': () => stage.play(), ArrowUp: () => step(-1), ArrowDown: () => step(1), ArrowLeft: () => stage.seek(stage.second - 1), ArrowRight: () => stage.seek(stage.second + 1),
    m: () => stage.mute(), f: whole, n: write, d: pen, Enter: send, ...own,
  };
  return (e: KeyboardEvent): void => {
    const at = e.target as HTMLElement;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.help, .opened, .keys, .lightbox, .ed-menu')) return;
    if (at.matches?.('textarea, select, input')) return;
    // A button that was reached with the keys is pressed with Space; one that was clicked is not pressed again.
    if (e.key === ' ' && at.matches?.('button:focus-visible, summary, video, audio')) return;
    if (e.key === 'Enter' && at.matches?.('button, a, summary, [role=button]')) return;
    if (e.key === 'Escape') { if (letGo()) e.preventDefault(); return; }
    const act = plain[e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
}

/** `root`: the page, where the box is found. Set once, so that they stand before the keys of the whole site for as long as the page does. */
export function useRoomKeys(root: RefObject<HTMLElement | null>, { stage, step, own }: Pick<Acts, 'stage' | 'step' | 'own'>): void {
  const now = useRef<Acts>(undefined);
  now.current = {
    stage, step, own, whole: wholeScreen,
    letGo: () => { const holds = stage.held !== undefined || stage.drawing; if (holds) putAway(stage); return holds; },
    write: () => root.current?.querySelector<HTMLElement>('.sp-box textarea')?.focus(),
    pen: () => root.current?.querySelector<HTMLElement>('.sp-pen')?.click(),
    send: () => root.current?.querySelector<HTMLElement>('.sp-send')?.click(),
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => roomKeys(now.current!)(e);
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);
}
