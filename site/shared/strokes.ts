/**
 * What they draw on a frame: free lines, each a row of points. A point is a part of the frame's width and a part of its
 * height, so a line lies on the same stone in a picture of any size. Pure.
 */
export type Point = readonly [x: number, y: number];
export type Line = readonly Point[];
/** Everything they did, in its order. "clear" takes the lines before it away, and Undo brings them back. */
export type Drawing = readonly (Line | 'clear')[];

/** How a line looks, on the page and in the picture that is kept: widths as parts of the frame's width. */
export const LOOK = { colour: '#ff3fd8', edge: '#141414', width: 0.0055, edgeWidth: 0.0105 } as const;
/** What one saved drawing may hold. The page thins its lines until they fit; the server takes no more. */
export const MOST_POINTS = 2400;

const part = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 10_000) / 10_000;

/**
 * A place on the screen, as a part of the box the frame is drawn in. Beside the frame is its nearest edge. `turned`: the
 * frame is drawn on its side, a quarter turn to the right, so its width runs down the screen.
 */
export function pointIn(box: { left: number; top: number; width: number; height: number }, x: number, y: number, turned = false): Point {
  const [across, down] = [(x - box.left) / box.width, (y - box.top) / box.height];
  return turned ? [part(down), part(1 - across)] : [part(across), part(down)];
}

/** The lines that stand. */
export const linesOf = (drawing: Drawing): Line[] => drawing.slice(drawing.lastIndexOf('clear') + 1) as Line[];
export const withLine = (drawing: Drawing, line: Line): Drawing => (line.length ? [...drawing, line] : drawing);
export const undone = (drawing: Drawing): Drawing => drawing.slice(0, -1);
export const cleared = (drawing: Drawing): Drawing => (linesOf(drawing).length ? [...drawing, 'clear'] : drawing);

/**
 * A small ring on a picture, drawn from close by, has a finer line, or it would cover what it goes round: how much of
 * the usual width, 1 to a quarter. A dot keeps all of it.
 */
export function fineness(line: Line, shape: number): number {
  const side = (at: 0 | 1) => { const all = line.map((p) => p[at]); return Math.max(...all) - Math.min(...all); };
  const across = Math.hypot(side(0), side(1) * shape);
  return across < 0.003 ? 1 : Math.max(0.25, Math.min(1, across / 0.12));
}

/** `shape`: the frame's height over its width, so that a distance counts the same both ways. */
function away([px, py]: Point, [ax, ay]: Point, [bx, by]: Point, shape: number): number {
  const [dx, dy, ex, ey] = [bx - ax, (by - ay) * shape, px - ax, (py - ay) * shape];
  const long = dx * dx + dy * dy;
  const t = long ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / long)) : 0;
  return Math.hypot(ex - t * dx, ey - t * dy);
}

/** The same line with fewer points: none of those left out lay further from it than `near`, a part of the width. */
export function thinned(line: Line, shape: number, near = 0.0006): Line {
  if (line.length < 3) return line;
  const keep = new Set([0, line.length - 1]);
  const open: [number, number][] = [[0, line.length - 1]];
  for (let next = open.pop(); next; next = open.pop()) {
    const [from, to] = next;
    let far = near;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = away(line[i], line[from], line[to], shape);
      if (d > far) [far, at] = [d, i];
    }
    if (at < 0) continue;
    keep.add(at);
    open.push([from, at], [at, to]);
  }
  return line.filter((_, i) => keep.has(i));
}

const count = (lines: readonly Line[]) => lines.reduce((sum, line) => sum + line.length, 0);

/** Lines light enough to be sent: thinned a little more, and again, until all of them fit. */
export function fitted(lines: readonly Line[], shape: number, most = MOST_POINTS): Line[] {
  let out = [...lines];
  for (let near = 0.0012; count(out) > most && near < 1; near *= 2) out = out.map((line) => thinned(line, shape, near));
  return out;
}

/** Lines that came from outside: undefined where they are not in this shape or are too many. */
export function readLines(v: unknown): Line[] | undefined {
  const isPart = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 1;
  if (!Array.isArray(v) || !v.every((line) => Array.isArray(line) && line.length > 0
    && line.every((p) => Array.isArray(p) && p.length === 2 && p.every(isPart)))) return undefined;
  return count(v as Line[]) <= MOST_POINTS ? (v as Line[]) : undefined;
}
