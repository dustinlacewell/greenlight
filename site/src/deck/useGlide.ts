/** The row of options that is swiped: which one is in front, and the way to another. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** long enough to see the mark sit on the one just judged */
const BEAT = 340;

export function useGlide(many: number, stands: unknown) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  /** where a glide of our own is going: the places it passes on the way are not where the thumb is */
  const going = useRef<number>(undefined);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hold = () => clearTimeout(waiting.current);
  useEffect(() => hold, []);
  // Back from the player or the keyboard: stand where they were.
  useLayoutEffect(() => {
    const t = track.current;
    if (t) t.scrollTo({ left: at * t.clientWidth, behavior: 'instant' });
  }, [stands]);
  const show = (to: number) => {
    hold();
    const t = track.current;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    going.current = t && Math.abs(t.scrollLeft - to * t.clientWidth) > 1 ? to : undefined;
    setAt(to);
    t?.scrollTo({ left: to * t.clientWidth, behavior: still ? 'instant' : 'smooth' });
  };
  const scrolled = () => {
    const t = track.current!;
    const i = Math.round(t.scrollLeft / t.clientWidth);
    if (going.current !== undefined) {
      if (Math.abs(t.scrollLeft - going.current * t.clientWidth) < 2) going.current = undefined;
    } else if (i !== at && i >= 0 && i < many) {
      hold();
      setAt(i);
    }
  };
  /** A finger on the row takes it over. */
  const grabbed = () => { hold(); going.current = undefined; };
  const later = (to: number) => { hold(); waiting.current = setTimeout(() => show(to), BEAT); };
  return { track, at, setAt, show, later, hold, scrolled, grabbed };
}
