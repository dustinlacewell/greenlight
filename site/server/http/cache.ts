/**
 * Who may keep an answer, and for how long. Every one is for the visitor's own browser: none may be kept by a cache
 * that others share. Pure.
 */
export const CACHE = {
  /** the name holds a hash or the file's own time: a new file has a new name */
  forGood: 'private, max-age=31536000, immutable',
  /** kept, but asked again every time: an answer that has not changed costs a few hundred bytes */
  askAgain: 'private, no-cache',
  never: 'no-store',
  aDay: 'private, max-age=86400',
  aMinute: 'private, max-age=60',
} as const;

/** A small picture asked for with the file's own time never changes under that address. */
export const pictureCache = (asked: string | null, mtime: number): string =>
  asked === String(Math.round(mtime)) ? CACHE.forGood : CACHE.aDay;
