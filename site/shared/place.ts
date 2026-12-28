/**
 * Where the shots of a scene stand in its time. A shot with `at` starts there, seconds from the scene's start;
 * one without follows the shot before it. Moving one never pushes another: it goes only where there is room. Pure.
 */
export interface Timed { id: string; seconds: number; at?: number }
export interface Placed<T extends Timed> { shot: T; start: number }
export interface Spot { id: string; at: number | null }

export function starts<T extends Timed>(shots: T[]): Placed<T>[] {
  let end = 0;
  return shots.map((shot) => {
    const start = Math.max(shot.at ?? 0, end);
    end = start + shot.seconds;
    return { shot, start };
  });
}

/** The scene's length, or longer when its shots do not fit in it. */
export const roomOf = (seconds: number, shots: Timed[]): number =>
  Math.max(seconds, ...starts(shots).map((p) => p.start + p.shot.seconds));

/** The stretches of the scene that no shot fills. */
export function holes(seconds: number, shots: Timed[]): { start: number; seconds: number }[] {
  const out: { start: number; seconds: number }[] = [];
  let end = 0;
  for (const { shot, start } of starts(shots)) {
    if (start > end) out.push({ start: end, seconds: start - end });
    end = start + shot.seconds;
  }
  if (seconds > end) out.push({ start: end, seconds: seconds - end });
  return out;
}

const STEP = 5;

/**
 * Every shot's start after `id` is put as near to `wanted` as the others leave room for, in the order of time.
 * Undefined when the scene has no free stretch that is long enough.
 */
export function place(seconds: number, shots: Timed[], id: string, wanted: number): { id: string; at: number }[] | undefined {
  const now = starts(shots);
  const mine = now.find((p) => p.shot.id === id);
  if (!mine) return;
  const others = now.filter((p) => p !== mine);
  const length = mine.shot.seconds;
  // The free stretches as the others stand, this one lifted out.
  const free: [number, number][] = [];
  let end = 0;
  for (const o of others) {
    free.push([end, o.start]);
    end = o.start + o.shot.seconds;
  }
  free.push([end, seconds]);
  const snapped = Math.round(wanted / STEP) * STEP;
  const spots = free.filter(([a, b]) => b - a >= length).map(([a, b]) => Math.max(a, Math.min(b - length, snapped)));
  if (spots.length === 0) return;
  const at = spots.reduce((best, s) => (Math.abs(s - wanted) < Math.abs(best - wanted) ? s : best));
  return [...others.map((o) => ({ id: o.shot.id, at: o.start })), { id, at }].sort((a, b) => a.at - b.at);
}
