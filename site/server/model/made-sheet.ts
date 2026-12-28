/**
 * A sheet of stills cut back into its stills. Caption bands of one dark tone part the rows where there are any; else,
 * and for the columns, a seam is a line where nearly every dot jumps, far more than in the lines beside it. Pure.
 */
export interface Box { x: number; y: number; w: number; h: number }
export interface Grid { rows: Box[][]; w: number; h: number }

/** Raised when the rule of cutting changes: kept cuts are then made anew. */
export const CUT = 1;
const JUMP = 6;
const SEAM = 0.18;

/** Runs of picture rows between bands of one tone. Sheet rows are all as high as each other; else there are none. */
function bands(grey: Uint8Array, w: number, h: number): [number, number][] {
  const tone = grey[0];
  const band = Array.from({ length: h }, (_, y) => {
    let n = 0;
    for (let x = 0; x < w; x++) if (Math.abs(grey[y * w + x] - tone) <= 2) n++;
    return n > w * 0.6;
  });
  const out: [number, number][] = [];
  let from = -1;
  for (let y = 0; y <= h; y++) {
    const picture = y < h && !band[y];
    if (picture && from < 0) from = y;
    if (!picture && from >= 0) { if (y - from >= 40) out.push([from, y]); from = -1; }
  }
  const high = out.map(([a, b]) => b - a);
  const whole = out.length > 1 && Math.max(...high) - Math.min(...high) <= Math.max(4, Math.max(...high) * 0.04);
  return whole ? out : [];
}

/** How many equal parts the lines `spans` part `length` into: the most, up to six, whose every border is a seam. */
function parts(length: number, seam: (at: number) => number): number {
  const jumps = new Map<number, number>();
  const at = (i: number) => jumps.get(i) ?? (jumps.set(i, seam(i)), jumps.get(i)!);
  const strong = (i: number): boolean => {
    for (let k = i - 6; k <= i + 6; k++) {
      const near = [k - 7, k - 4, k + 4, k + 7].map(at).sort((a, b) => a - b);
      if (at(k) - (near[1] + near[2]) / 2 > SEAM) return true;
    }
    return false;
  };
  for (let n = 6; n > 1; n--) {
    if (length / n < 60) continue;
    if (Array.from({ length: n - 1 }, (_, i) => Math.round((length * (i + 1)) / n)).every(strong)) return n;
  }
  return 1;
}

export function cut(grey: Uint8Array, w: number, h: number): Grid {
  let spans = bands(grey, w, h);
  if (!spans.length) {
    const rows = parts(h, (y) => {
      if (y < 1 || y >= h) return 0;
      let n = 0;
      for (let x = 0; x < w; x++) if (Math.abs(grey[y * w + x] - grey[(y - 1) * w + x]) > JUMP) n++;
      return n / w;
    });
    spans = Array.from({ length: rows }, (_, i) => [Math.round((h * i) / rows), Math.round((h * (i + 1)) / rows)]);
  }
  const high = spans.reduce((n, [a, b]) => n + b - a, 0);
  const cols = parts(w, (x) => {
    if (x < 1 || x >= w) return 0;
    let n = 0;
    for (const [a, b] of spans) for (let y = a; y < b; y++) if (Math.abs(grey[y * w + x] - grey[y * w + x - 1]) > JUMP) n++;
    return n / high;
  });
  const wide = w / cols;
  const pad = cols > 1 || spans.length > 1 ? 4 : 0;
  return {
    w, h,
    rows: spans.map(([a, b]) => Array.from({ length: cols }, (_, c) => ({
      x: Math.round(c * wide) + pad, y: a + pad, w: Math.round(wide) - 2 * pad, h: b - a - 2 * pad,
    }))),
  };
}

/** `count` of a list, spread evenly from the first to the last. */
export function spread<T>(all: T[], count: number): T[] {
  if (all.length <= count) return all;
  return Array.from({ length: count }, (_, i) => all[Math.round((i * (all.length - 1)) / (count - 1))]);
}

/** Is "x,y,w,h" a piece of a picture of this size? Pure. */
export function liesIn(cell: string, size?: { w: number; h: number }): boolean {
  if (!size || !/^\d{1,5}(,\d{1,5}){3}$/.test(cell)) return false;
  const [x, y, w, h] = cell.split(',').map(Number);
  return w > 0 && h > 0 && x + w <= size.w && y + h <= size.h;
}
