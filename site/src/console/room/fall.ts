/**
 * How the light of the film falls on a thing beside it. The film is what it is: a sheet of light, each part of it with its
 * own colour. A thing has four sides; each gets the light of the parts it faces, and less of it the further away they are. Pure.
 */
import type { Box } from '../../ui/table/brightest.ts';

/** The film as a few dots of colour, 0 to 255, four numbers each, row by row. */
export interface Film { box: Box; dots: ArrayLike<number>; wide: number; high: number }
/** red, green, blue as they are shown, and how much of it: 0 to 1 */
export type Fall = [number, number, number, number];
export interface Falls { n: Fall; e: Fall; s: Fall; w: Fall }

/** The film stands so far above the skin of the keys, in px: this near, it gets no brighter. */
const ABOVE = 46;
/** The room is dark and the eye has opened for it: the film is by far the brightest thing in it. */
const STRONG = 5;
/** A black thing beside a coloured light is seen in that colour, more than a white one: the eye measures it against the grey of the rest. */
const PURE = 1.6;
const light = Float32Array.from({ length: 256 }, (_, c) => (c <= 10 ? c / 3294.6 : ((c / 255 + .055) / 1.055) ** 2.4));
const shown = (l: number) => Math.round(255 * (l <= .0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - .055));

function asShown(r: number, g: number, b: number): Fall {
  const most = Math.max(r, g, b);
  if (most < .002) return [0, 0, 0, 0];
  // Colour and amount apart: the share on the page is the amount, bent as the eye bends it, and never quite whole.
  const [pr, pg, pb] = [r, g, b].map((c) => shown((c / most) ** PURE));
  return [pr, pg, pb, 1 - Math.exp(-1.3 * (most * STRONG) ** .6)];
}

export function fallOn({ box, dots, wide, high }: Film, thing: Box): Falls {
  const [x, y] = [thing.left + thing.width / 2, thing.top + thing.height / 2];
  const cell = (box.width / wide) * (box.height / high);
  const sum = new Float64Array(12);
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const [dx, dy] = [box.left + (i + .5) * box.width / wide - x, box.top + (j + .5) * box.height / high - y];
    const far2 = dx * dx + dy * dy + ABOVE * ABOVE;
    const share = cell / (Math.PI * far2 * Math.sqrt(far2));
    const at = (j * wide + i) * 4;
    const [r, g, b] = [light[dots[at] | 0] * share, light[dots[at + 1] | 0] * share, light[dots[at + 2] | 0] * share];
    const ways = [-dy, dx, dy, -dx];
    for (let k = 0; k < 4; k++) if (ways[k] > 0) { sum[k * 3] += r * ways[k]; sum[k * 3 + 1] += g * ways[k]; sum[k * 3 + 2] += b * ways[k]; }
  }
  const [n, e, s, w] = [0, 3, 6, 9].map((k) => asShown(sum[k], sum[k + 1], sum[k + 2]));
  return { n, e, s, w };
}

/** The lamp hangs over the middle of the desk's far edge. How far a thing lies to the right of it, -1 to 1: it gets that much light from the side. */
export const aside = (thing: Box, wide: number): number => Math.max(-1, Math.min(1, (thing.left + thing.width / 2 - wide / 2) / 900));
