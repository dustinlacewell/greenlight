/**
 * The things of the console as solids: a plate with a hole, a cap that stands in it, a slot, the knob of a fader. One unit
 * is one px of the page. x goes right, y away from the one who sits there, z up; the plate's top is z = 0. Pure.
 */
export type V = [number, number, number];

/** We look down on the desk from in front of it, so far from upright. */
export const TILT = 28 * Math.PI / 180;
export const [SIN, COS] = [Math.sin(TILT), Math.cos(TILT)];

/** a cap stands so high when nobody presses it, and so low at the bottom of its travel */
export const UP = 4.6;
export const DOWN = -1.4;
export const topAt = (depth: number): number => UP + (DOWN - UP) * depth;
/** what the eye sees of the travel, in px */
export const SEEN_TRAVEL = (UP - DOWN) * SIN;

export interface Cap { /** half its size at its foot */ hx: number; hy: number; corner: number; top: number; /** its sides lean in, px for each px of height */ lean: number; edge: number; /** a groove across its top, for the knob */ groove?: boolean }
export interface Hole { hx: number; hy: number; corner: number; floor: number; lip: number }
export interface Scene { cap?: Cap; hole?: Hole; /** how deep the skin's relief is */ grain: number; /** another skin down in the hole */ deep?: { albedo: number; rough: number; cut: number; shine: number } }

/** how far outside a rectangle with round corners */
function round2(x: number, y: number, hx: number, hy: number, r: number): number {
  const qx = Math.abs(x) - hx + r;
  const qy = Math.abs(y) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
/** `side` and `top` are distances to two faces; the edge between them is rounded by `r` */
const edged = (side: number, top: number, r: number): number => Math.hypot(Math.max(side + r, 0), Math.max(top + r, 0)) + Math.min(Math.max(side, top) + r, 0) - r;

export function capAt({ hx, hy, corner, top, lean, edge, groove }: Cap, x: number, y: number, z: number): number {
  const inward = Math.max(0, z) * lean;
  const d = edged(round2(x, y, hx - inward, hy - inward, corner), z - top, edge);
  if (!groove) return d;
  const line = Math.hypot(x, z - top - .25) - .85;
  return Math.max(d, -line);
}
export function plateAt({ hx, hy, corner, floor, lip }: Hole, x: number, y: number, z: number): number {
  return Math.min(edged(-round2(x, y, hx, hy, corner), z, lip), z - floor);
}
export function distance(s: Scene, x: number, y: number, z: number): number {
  const c = s.cap ? capAt(s.cap, x, y, z) : Infinity;
  return s.hole ? Math.min(c, plateAt(s.hole, x, y, z)) : Math.min(c, z);
}

/** The skin: a fine relief all over, the same again after each `PERIOD` px of the page, so that the middle of a side can be laid end to end. */
export const PERIOD = 24;
const [NX, NZ] = [56, 32];
const table = (() => { let s = 7919; return Float32Array.from({ length: NX * NX * NZ }, () => { s = (s * 48271) % 2147483647; return s / 2147483647 - .5; }); })();
const at = (i: number, j: number, k: number) => table[(((i % NX) + NX) % NX) + NX * ((((j % NX) + NX) % NX) + NX * (((k % NZ) + NZ) % NZ))];
function relief(x: number, y: number, z: number): number {
  const [u, v, w] = [x * NX / PERIOD, y * COS * NX / PERIOD, z * NX / PERIOD];
  const [i, j, k] = [Math.floor(u), Math.floor(v), Math.floor(w)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [a, b, c] = [s(u - i), s(v - j), s(w - k)];
  const mix = (p: number, q: number, t: number) => p + (q - p) * t;
  return mix(mix(mix(at(i, j, k), at(i + 1, j, k), a), mix(at(i, j + 1, k), at(i + 1, j + 1, k), a), b),
    mix(mix(at(i, j, k + 1), at(i + 1, j, k + 1), a), mix(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c);
}

const unit = ([x, y, z]: V): V => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/** Which way the surface faces there with its skin, and how much it is an edge: an edge is cut finer than a face. The bare desk has no skin here, the page has its own. */
export function facing(s: Scene, x: number, y: number, z: number): { n: V; edge: number } {
  const e = .02;
  const n = unit([distance(s, x + e, y, z) - distance(s, x - e, y, z), distance(s, x, y + e, z) - distance(s, x, y - e, z), distance(s, x, y, z + e) - distance(s, x, y, z - e)]);
  const edge = Math.min(1, Math.max(0, (.998 - n[2]) / .014)) * Math.min(1, Math.max(0, (n[2] - .22) / .1));
  const desk = z < .05 && z > -.05 && n[2] > .99;
  const k = desk ? 0 : s.grain * (1 - .65 * edge);
  const g = .1;
  const r: V = [relief(x + g, y, z) - relief(x - g, y, z), relief(x, y + g, z) - relief(x, y - g, z), relief(x, y, z + g) - relief(x, y, z - g)];
  const along = r[0] * n[0] + r[1] * n[1] + r[2] * n[2];
  return { n: unit([n[0] - k * (r[0] - along * n[0]), n[1] - k * (r[1] - along * n[1]), n[2] - k * (r[2] - along * n[2])]), edge };
}

/** Where a ray meets the scene first, or -1. */
export function meet(s: Scene, o: V, d: V, far: number): number {
  let t = .02;
  for (let i = 0; i < 90 && t < far; i++) {
    const z = o[2] + d[2] * t;
    if (z > UP + 1 && d[2] > 0) return -1;
    const gap = distance(s, o[0] + d[0] * t, o[1] + d[1] * t, z);
    if (gap < .004) return t;
    t += Math.max(gap * .92, .004);
  }
  return -1;
}
