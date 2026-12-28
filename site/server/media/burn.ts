/** Lines drawn into the dots of a picture, as the page draws them: a dark edge first, the bright line over it. Pure. */
import { fineness, LOOK, type Line } from '../../shared/strokes.ts';

type Rgb = [number, number, number];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

/** How much of each dot the lines cover, 0 to 1, when each is this many dots wide. Ends and corners are round. */
function covered(lines: readonly Line[], width: number, height: number, thickOf: (line: Line) => number): Float32Array {
  const out = new Float32Array(width * height);
  const piece = (reach: number, ax: number, ay: number, bx: number, by: number) => {
    const [dx, dy] = [bx - ax, by - ay];
    const long = dx * dx + dy * dy;
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(ax, bx) - reach)), Math.min(width - 1, Math.ceil(Math.max(ax, bx) + reach))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(ay, by) - reach)), Math.min(height - 1, Math.ceil(Math.max(ay, by) + reach))];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const [ex, ey] = [x + 0.5 - ax, y + 0.5 - ay];
        const t = long ? Math.max(0, Math.min(1, (ex * dx + ey * dy) / long)) : 0;
        const v = Math.min(1, reach - Math.hypot(ex - t * dx, ey - t * dy));
        const i = y * width + x;
        if (v > out[i]) out[i] = v;
      }
    }
  };
  for (const line of lines) {
    const reach = thickOf(line) / 2 + 0.5;
    const at = line.map(([x, y]) => [x * width, y * height] as const);
    at.forEach(([x, y], i) => piece(reach, ...(at[i - 1] ?? [x, y]), x, y));
  }
  return out;
}

function painted(dots: Buffer, cover: Float32Array, [r, g, b]: Rgb): void {
  for (let i = 0; i < cover.length; i++) {
    const v = cover[i];
    if (!v) continue;
    const k = i * 3;
    dots[k] += (r - dots[k]) * v;
    dots[k + 1] += (g - dots[k + 1]) * v;
    dots[k + 2] += (b - dots[k + 2]) * v;
  }
}

/** `dots`: three bytes for each, row after row; a new row of them comes back. `fine`: a picture, where a small line is a finer one. */
export function burnt(dots: Buffer, width: number, height: number, lines: readonly Line[], fine = false): Buffer {
  const wide = (part: number) => (line: Line) => part * width * (fine ? fineness(line, height / width) : 1);
  const out = Buffer.from(dots);
  painted(out, covered(lines, width, height, wide(LOOK.edgeWidth)), rgb(LOOK.edge));
  painted(out, covered(lines, width, height, wide(LOOK.width)), rgb(LOOK.colour));
  return out;
}
