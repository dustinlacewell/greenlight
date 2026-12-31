/** The same numbers each time. */
export function dice(seed: number) {
  let s = seed;
  const roll = (): number => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const whole = (below: number) => Math.floor(roll() * below);
  return { roll, whole, one: <T>(of: readonly T[]): T => of[whole(of.length)], some: <T>(most: number, make: (i: number) => T): T[] => Array.from({ length: whole(most + 1) }, (_, i) => make(i)) };
}
