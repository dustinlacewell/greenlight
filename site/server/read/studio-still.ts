/** Which frame of a film, and which still of a sheet, says most. Pure. */

/** How far the dots of a picture stand apart: a black or an even frame says least. */
export function contrast(grey: Uint8Array): number {
  if (!grey.length) return 0;
  let sum = 0, squares = 0;
  for (const v of grey) { sum += v; squares += v * v; }
  return squares / grey.length - (sum / grey.length) ** 2;
}

/** A line of a gutter: next to all of it dark. */
const DARK = 20;
const ALL = 0.98;

/** The stills between narrow dark gutters, when they are of one size; else the whole as one. */
function spans(length: number, across: number, dot: (at: number, i: number) => number): [number, number][] {
  const gutter = Array.from({ length }, (_, at) => {
    let dark = 0;
    for (let i = 0; i < across; i++) if (dot(at, i) < DARK) dark++;
    return dark >= across * ALL;
  });
  const out: [number, number][] = [];
  const gaps: number[] = [];
  for (let at = 0, from = -1; at <= length; at++) {
    const picture = at < length && !gutter[at];
    if (picture && from < 0) {
      from = at;
      if (out.length) gaps.push(at - out.at(-1)![1]);
    }
    if (!picture && from >= 0) { out.push([from, at]); from = -1; }
  }
  const sizes = out.map(([a, b]) => b - a);
  const sheet = out.length > 1 && gaps.every((g) => g <= length * 0.04) && Math.min(...sizes) > length * 0.1
    && Math.max(...sizes) - Math.min(...sizes) <= Math.max(...sizes) * 0.06;
  return sheet ? out : [[0, length]];
}

/** The last still of a sheet as parts of its width and height, or nothing for a picture that is no sheet. */
export function lastStill(grey: Uint8Array, w: number, h: number): { x: number; y: number; w: number; h: number } | undefined {
  const [top, bottom] = spans(h, w, (y, x) => grey[y * w + x]).at(-1)!;
  const [left, right] = spans(w, bottom - top, (x, y) => grey[(top + y) * w + x]).at(-1)!;
  if (top === 0 && left === 0 && bottom === h && right === w) return;
  return { x: left / w, y: top / h, w: (right - left) / w, h: (bottom - top) / h };
}
