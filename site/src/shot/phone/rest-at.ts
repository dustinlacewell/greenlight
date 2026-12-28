/** the room over the first bubble in sight */
const OVER = 8;

/**
 * Where a talk rests: at its foot, moved on to the first bubble that stands there whole. `tops`: of the bubbles, in the
 * whole length; `empty`: the room to be left at the foot for it. The newest is never moved out of sight. Pure.
 */
export function restAt(tops: number[], length: number, height: number): { scroll: number; empty: number } {
  const most = length - height;
  if (most <= 0 || !tops.length) return { scroll: 0, empty: 0 };
  const top = tops.find((t) => t - OVER >= most) ?? tops.at(-1)!;
  const scroll = Math.max(0, top - OVER);
  return { scroll, empty: Math.max(0, scroll - most) };
}
