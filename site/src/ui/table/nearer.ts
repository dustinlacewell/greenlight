/** One light passes into the next: a part of the way at each step, and there when it is as near as the eye can tell. Pure. */
export type Colour = [number, number, number];
const PART = .3;
const SAME = 2;

export function nearer(from: Colour, to: Colour, atOnce = false): Colour {
  const far = Math.max(...to.map((c, i) => Math.abs(c - from[i])));
  if (far < SAME) return from;
  return atOnce ? to : from.map((c, i) => c + (to[i] - c) * PART) as Colour;
}
