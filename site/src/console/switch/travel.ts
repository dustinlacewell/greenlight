/**
 * The switch under a key, as a body with a mass on a spring: a little slack, then the bump that has to be overcome, then
 * the floor. A finger pushes; when it goes, the spring sends the key back, faster than it went down, a hair too far.
 * Depth 0 is up, 1 is the floor. Light, shadow and lamp follow the depth. Pure.
 */
export interface Motion { depth: number; speed: number }
export interface Push { /** a finger is on it */ down: boolean; /** where it comes to rest without one: 0, or where its latch holds it */ rest: number }

/** where a latch holds a key that is on: nearly level with the desk */
export const LATCHED = .68;
/** steps of one half millisecond: at the floor a key is stopped within two */
const STEP = .0005;
const FINGER = 1500;
const SPRING = 1500;
const BUMP = 1210;
const WHERE = .36;
/** how far a key let go flies past its rest */
export const OVER = -.07;

/** What pushes back at this depth: the spring, and the dome that buckles once it is pressed far enough. */
export function resistance(depth: number): number {
  const slack = Math.min(1, Math.max(0, depth) / .1);
  const dome = depth < WHERE ? depth / WHERE : Math.max(0, 1 - (depth - WHERE) / .16);
  return slack * (150 + 300 * depth + BUMP * Math.max(0, dome));
}

function forceOn({ depth, speed }: Motion, { down, rest }: Push): number {
  const floor = depth > 1 ? -90_000 * (depth - 1) - 260 * speed : 0;
  if (down) return FINGER - resistance(depth) - 70 * speed + floor;
  const away = depth - rest;
  return -(SPRING + 900 * Math.min(1, Math.abs(away) * 4)) * Math.sign(away) * Math.min(1, Math.abs(away) * 9) - 62 * speed + floor;
}

/** `ms` later. */
export function after(from: Motion, push: Push, ms: number): Motion {
  let { depth, speed } = from;
  for (let t = 0; t < ms / 1000; t += STEP) {
    speed += forceOn({ depth, speed }, push) * STEP;
    depth += speed * STEP;
    if (depth < OVER) { depth = OVER; speed = 0; }
  }
  return { depth, speed };
}
export const rests = ({ depth, speed }: Motion, { down, rest }: Push): boolean =>
  Math.abs(depth - (down ? 1 : rest)) < .03 && Math.abs(speed) < .8;
/** A tap that is over before the key was at its floor goes on until it is: the whole travel is always seen. */
export const atFloor = ({ depth }: Motion): boolean => depth > .97;
