/** A finger on a key: it writes how deep the key is as `--d` on it, and nothing else. All that is seen follows from that number. */
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { after, atFloor, LATCHED, rests, type Motion } from './travel.ts';

/** A frame that came late does not make the key jump. */
const LONGEST = 34;
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function travelOf(write: (depth: number) => void, rest: number) {
  let motion: Motion = { depth: rest, speed: 0 };
  let [held, owed, frame, last] = [false, false, 0, 0];
  const now = () => ({ down: held || owed, rest });
  const beat = (at: number) => {
    motion = after(motion, now(), Math.min(LONGEST, last ? at - last : 8));
    last = at;
    if (atFloor(motion)) owed = false;
    const done = rests(motion, now());
    if (done) motion = { depth: now().down ? 1 : rest, speed: 0 };
    write(motion.depth);
    if (done) { frame = 0; last = 0; } else frame = requestAnimationFrame(beat);
  };
  const go = () => {
    if (still()) { owed = false; motion = { depth: held ? 1 : rest, speed: 0 }; return write(motion.depth); }
    frame ||= requestAnimationFrame(beat);
  };
  return {
    press() { held = owed = true; go(); },
    /** the finger is gone: a short tap still goes to the floor first */
    free() { if (held) { held = false; go(); } },
    /** it slid off, or the page took the finger to scroll: back at once */
    leave() { if (held) { held = owed = false; go(); } },
    settle(next: number) { if (next !== rest) { rest = next; go(); } },
    stop() { cancelAnimationFrame(frame); frame = 0; },
  };
}

export function useTravel(ref: RefObject<HTMLElement | null>, on: boolean, off?: boolean) {
  const rest = on ? LATCHED : 0;
  const first = useRef(rest);
  const travel = useMemo(() => travelOf((d) => ref.current?.style.setProperty('--d', d.toFixed(3)), first.current), [ref]);
  useEffect(() => { travel.settle(rest); }, [rest, travel]);
  useEffect(() => () => travel.stop(), [travel]);
  const hand = useMemo(() => {
    /** a mouse or finger that went down on this key and is still down */
    let mine = false;
    return {
      onPointerDown: (e: React.PointerEvent) => { if (e.button === 0) { mine = true; travel.press(); addEventListener('pointerup', () => { mine = false; }, { once: true }); } },
      onPointerUp: () => travel.free(),
      onPointerLeave: () => travel.leave(),
      onPointerEnter: () => { if (mine) travel.press(); },
      onPointerCancel: () => { mine = false; travel.leave(); },
      onKeyDown: (e: React.KeyboardEvent) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) travel.press(); },
      onKeyUp: () => travel.free(),
      onBlur: () => travel.free(),
    };
  }, [travel]);
  return { hand: off ? {} : hand, depth: first.current };
}
