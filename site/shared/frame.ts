/**
 * The frames of a film by number, so that the page, the picture and the note mean the same one. The clock of a player
 * is a little off, and a second with three decimals finds its frame again. Pure.
 */
export interface Rate { fps: number; frames: number }

export const frameOf = (second: number, { fps, frames }: Rate): number =>
  Math.max(0, Math.min(frames - 1, Math.floor(second * fps + 0.05)));
export const secondOf = (frame: number, { fps }: Rate): number => Math.round((frame / fps) * 1000) / 1000;
/** The second a player is set to so that it shows this frame, and not the one beside it. */
export const showsAt = (second: number, rate: Rate): number => (frameOf(second, rate) + 0.5) / rate.fps;
/** One frame on or back; the ends are the ends. */
export const stepped = (second: number, by: number, rate: Rate): number =>
  secondOf(Math.max(0, Math.min(rate.frames - 1, frameOf(second, rate) + by)), rate);
/** Whether a film of this length has this second at all. The last picture may stand a moment longer. */
export const inFilm = (second: number, { fps, frames }: Rate): boolean =>
  Number.isFinite(second) && second >= 0 && second <= frames / fps + 1;

/** "0:45.04": a frame's own time, as they read it. */
export const clockOf = (second: number): string => {
  const [whole, rest] = second.toFixed(2).split('.');
  return `${Math.floor(+whole / 60)}:${String(+whole % 60).padStart(2, '0')}.${rest}`;
};
