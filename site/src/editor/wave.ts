/** The sound under a clip, as bars. The server tells twenty numbers a second, in even steps of the ear (server/media/loudness.ts). Pure. */
const A_SECOND = 20;
/** what 0 stands for, in decibels under the loudest */
const FLOOR = 60;

/** 0 to 1. The root of the sound's own size, so that a quiet place is low and a loud one stands out. */
export const heightOf = (loudness: number): number => (loudness > 0 ? 10 ** (((loudness / 100 - 1) * FLOOR) / 40) : 0);

/** The heights of `count` bars, each `step` seconds long, from second `from` of the film: of each the loudest moment. */
export function bars(loud: number[], from: number, step: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const first = Math.floor((from + i * step) * A_SECOND);
    const last = Math.max(first + 1, Math.floor((from + (i + 1) * step) * A_SECOND));
    let most = 0;
    for (let n = first; n < last; n++) most = Math.max(most, loud[n] ?? 0);
    return heightOf(most);
  });
}
