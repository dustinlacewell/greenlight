/** Which moments of a film somebody must see who cannot see it move. Pure: works on small grey pictures, one `Uint8Array` each. */
import { rounded } from '../formats/numbers.ts';
export { clock } from './hearing.ts';

/** less change than this, of 255: the same picture */
const STILL = 1.2;
const PATCH = 2;

/** How unlike two pictures are: the whole of them, and the patch that changed most, so that a small event counts. */
function apart(a: Uint8Array, b: Uint8Array, wide: number): number {
  const across = Math.ceil(wide / PATCH);
  const patches = new Float64Array(across * Math.ceil(a.length / wide / PATCH));
  let all = 0;
  for (let k = 0; k < a.length; k++) {
    const step = Math.abs(a[k] - b[k]);
    all += step;
    patches[Math.floor(Math.floor(k / wide) / PATCH) * across + Math.floor((k % wide) / PATCH)] += step;
  }
  return all / a.length + .25 * patches.reduce((x, y) => Math.max(x, y)) / PATCH ** 2;
}

interface Gap { a: number; b: number; change: number; at: number }

/** Half of them by the clock. Then always the picture that is least like its chosen neighbours: a flash cannot slip between two. `wide`: signs in one row of a picture. */
export function pick(pictures: Uint8Array[], most: number, wide: number): number[] {
  const last = pictures.length - 1;
  const half = Math.max(2, Math.min(pictures.length, Math.floor(most / 2)));
  const chosen = [...new Set(Array.from({ length: half }, (_, k) => rounded(last * k / (half - 1))))].sort((a, b) => a - b);
  /** The picture between two chosen ones that is least like both. */
  const between = (a: number, b: number): Gap[] => {
    let best: Gap | undefined;
    for (let k = a + 1; k < b; k++) {
      const change = Math.min(apart(pictures[k], pictures[a], wide), apart(pictures[k], pictures[b], wide));
      if (!best || change > best.change) best = { a, b, change, at: k };
    }
    return best ? [best] : [];
  };
  let gaps = chosen.slice(1).flatMap((b, k) => between(chosen[k], b));
  while (chosen.length < most && gaps.length) {
    const widest = gaps.reduce((x, y) => (y.change > x.change ? y : x));
    if (widest.change < STILL) break;
    gaps = [...gaps.filter((g) => g !== widest), ...between(widest.a, widest.at), ...between(widest.at, widest.b)];
    chosen.push(widest.at);
  }
  return chosen.sort((a, b) => a - b);
}
