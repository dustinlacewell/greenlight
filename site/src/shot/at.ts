/** The second of a film as the patron types it. Pure. */

export interface Typed { file: string; second?: number; typed?: string }

/** "0:12", "1:05" or "12" as seconds. Anything else: none. */
export function parseAt(text: string): number | undefined {
  const m = /^\s*(?:(\d{1,3})\s*[:.]\s*([0-5]\d)|(\d{1,4}))\s*s?\s*$/.exec(text);
  if (!m) return;
  return m[3] !== undefined ? +m[3] : +m[1] * 60 + +m[2];
}
