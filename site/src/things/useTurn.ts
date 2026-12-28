/** The next and the previous picture, by the arrow keys while nothing is typed, or by a swipe. A swipe is no tap. */
import { useContext, useEffect, useRef, type TouchEvent } from 'react';
import { KeysFrom } from './layer.ts';

export type Turn = (by: 1 | -1) => void;

/** How far a finger goes across before it means the next one. */
const FAR = 48;

/** Which way a finger went: nothing where it went up or down, or hardly at all. Pure. */
export const across = (dx: number, dy: number): 1 | -1 | undefined =>
  (Math.abs(dx) < FAR || Math.abs(dx) < 1.5 * Math.abs(dy) ? undefined : dx < 0 ? 1 : -1);

/** Gives what the picture's own box listens with. `swipes`: false while a finger moves the picture itself. */
export function useTurn(turn: Turn | undefined, swipes: boolean) {
  const layer = useContext(KeysFrom);
  const from = useRef<{ x: number; y: number }>(undefined);
  useEffect(() => {
    const box = layer?.current;
    if (!turn || !box) return;
    const on = (e: KeyboardEvent) => {
      if ((e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test((e.target as HTMLElement).tagName)) return;
      e.preventDefault();
      turn(e.key === 'ArrowRight' ? 1 : -1);
    };
    box.addEventListener('keydown', on);
    return () => box.removeEventListener('keydown', on);
  }, [turn, layer]);
  if (!turn || !swipes) return {};
  return {
    onTouchStart: (e: TouchEvent) => { from.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : undefined; },
    onTouchEnd: (e: TouchEvent) => {
      const { x, y } = from.current ?? {};
      from.current = undefined;
      const by = x === undefined ? undefined : across(e.changedTouches[0].clientX - x, e.changedTouches[0].clientY - y!);
      if (by) turn(by);
    },
  };
}
