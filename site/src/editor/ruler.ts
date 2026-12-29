/** The marks of the ruler over the line: one with its time about each inch, and four small ones between. Pure. */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const ROOM = 64;

export interface Tick { time: number; large: boolean }

export function ticks(seconds: number, scale: number): Tick[] {
  const step = STEPS.find((s) => s * scale >= ROOM) ?? STEPS[STEPS.length - 1];
  const small = step / 5;
  return Array.from({ length: Math.floor(seconds / small + 1e-6) + 1 }, (_, i) => ({ time: i * small, large: i % 5 === 0 }));
}

/** "1:07": the second that runs, not the nearest one. */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
