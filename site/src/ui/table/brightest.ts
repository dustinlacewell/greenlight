/** Which picture lights the table: of those one can see, the largest; of two alike, the one nearer to where the eye rests. */
export interface Box { left: number; top: number; width: number; height: number }

const LEAST = 300;
/** the eye rests a little above the middle */
const EYE = .42;

/** The place in `boxes` of the picture that lights the room, or -1. */
export function brightest(boxes: Box[], width: number, height: number): number {
  let best = -1;
  let most = 0;
  boxes.forEach((b, i) => {
    if (b.width < LEAST) return;
    const wide = Math.min(b.left + b.width, width) - Math.max(b.left, 0);
    const high = Math.min(b.top + b.height, height) - Math.max(b.top, 0);
    if (wide <= 0 || high <= 0) return;
    const off = Math.abs(b.top + b.height / 2 - height * EYE) / height;
    const worth = wide * high * Math.max(.1, 1 - off);
    if (worth > most) { most = worth; best = i; }
  });
  return best;
}

/** The colour of the light: the mean of the picture, in which what is bright counts more. `null` for a dark one. */
export function colourOf(dots: ArrayLike<number>): [number, number, number] | null {
  let [r, g, b, all] = [0, 0, 0, 0];
  for (let i = 0; i < dots.length; i += 4) {
    const w = Math.max(dots[i], dots[i + 1], dots[i + 2]);
    r += dots[i] * w; g += dots[i + 1] * w; b += dots[i + 2] * w; all += w;
  }
  return all < dots.length ? null : [Math.round(r / all), Math.round(g / all), Math.round(b / all)];
}
