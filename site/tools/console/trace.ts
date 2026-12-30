/**
 * The light on the console, followed from the eye back to its source: straight, and once thrown back by what stands near.
 * Each light is followed alone, so that the page can turn it up and down and colour it by itself. Pure but for its dice.
 */
import { COS, SIN, UP, capAt, facing, meet, plateAt, type Scene, type V } from './solid.ts';

/** A lamp far away: where it stands in the sky, how large it is there, and how strong it is. */
export interface Lamp { /** degrees from straight behind the desk, to the right */ round: number; /** degrees above the desk */ above: number; /** half its width in degrees */ wide: number; /** half its height, where it is no disc */ high?: number; power: number }
/** black plastic, hard and matt, or the pale one. `cut`: how rough its edges are. */
export interface Skin { albedo: number; rough: number; cut: number; shine: number }

const RAD = Math.PI / 180;
export function wayTo({ round, above, wide, high = wide }: Lamp, a: number, b: number): V {
  const [r, t] = [Math.sqrt(a), 2 * Math.PI * b];
  const [az, el] = [(round + wide * r * Math.cos(t)) * RAD, Math.max(1, above + high * r * Math.sin(t)) * RAD];
  return [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)];
}
/** What the surface gives to the eye `v` of a light that comes from `l`: matt, and the broad sheen of a rough skin (GGX, Smith, Schlick). */
export function gives(n: V, v: V, l: V, { albedo, shine }: Skin, rough: number): number {
  const nl = n[0] * l[0] + n[1] * l[1] + n[2] * l[2];
  if (nl <= 0) return 0;
  const nv = Math.max(.02, n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
  const h: V = [l[0] + v[0], l[1] + v[1], l[2] + v[2]];
  const len = Math.hypot(...h);
  const nh = Math.max(0, (n[0] * h[0] + n[1] * h[1] + n[2] * h[2]) / len);
  const vh = Math.max(0, (v[0] * h[0] + v[1] * h[1] + v[2] * h[2]) / len);
  const a2 = rough ** 4;
  const d = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2);
  const k = rough * rough / 2;
  const g = 1 / ((nl * (1 - k) + k) * (nv * (1 - k) + k));
  const f = shine + (1 - shine) * (1 - vh) ** 5;
  return nl * (albedo / Math.PI + d * g * f / 4);
}

export const EYE: V = [0, -SIN, COS];
const INTO: V = [0, SIN, -COS];
/** The point above the desk from which one looks at this px of the page (y down, 0 where the plate's y = 0 is). */
const from = (sx: number, sy: number): V => { const z = UP + 2; return [sx, (-sy - z * SIN) / COS, z]; };

/** what is looked at: the light may be held up by all of the scene, the eye sees only this */
export type Seen = 'cap' | 'plate';
function firstSeen(s: Scene, seen: Seen, o: V): number {
  const of = seen === 'cap' ? (x: number, y: number, z: number) => capAt(s.cap!, x, y, z) : (x: number, y: number, z: number) => plateAt(s.hole!, x, y, z);
  let t = 0;
  for (let i = 0; i < 120 && t < 40; i++) {
    const gap = of(o[0] + INTO[0] * t, o[1] + INTO[1] * t, o[2] + INTO[2] * t);
    // Without a hole for it, a cap stands on the desk and ends there.
    if (gap < .003) return seen === 'cap' && !s.hole && o[2] + INTO[2] * t < 0 ? -1 : t;
    t += Math.max(gap * .92, .003);
  }
  return -1;
}

export type Dice = () => number;
export const dice = (seed: number): Dice => { let s = (seed * 7919 + 1) % 2147483647 || 1; return () => { s = (s * 48271) % 2147483647; return s / 2147483647; }; };

function direct(s: Scene, p: V, n: V, v: V, lamp: Lamp, skin: Skin, rough: number, roll: Dice): number {
  const l = wayTo(lamp, roll(), roll());
  const much = gives(n, v, l, skin, rough);
  return much && meet(s, p, l, 60) < 0 ? much * lamp.power : 0;
}
/** One look at one place: what of each lamp comes back, and whether anything is there. */
export function look(s: Scene, seen: Seen, sx: number, sy: number, lamps: Lamp[], on: Skin, roll: Dice, into: Float64Array): boolean {
  const o = from(sx, sy);
  const t = firstSeen(s, seen, o);
  if (t < 0) return false;
  const at = (q: V, d: V, far: number): V => [q[0] + d[0] * far, q[1] + d[1] * far, q[2] + d[2] * far];
  const hit = at(o, INTO, t);
  const { n, edge } = facing(s, ...hit);
  const skin = s.deep && hit[2] < -.9 ? s.deep : on;
  const rough = skin.rough + (skin.cut - skin.rough) * edge;
  const p = at(hit, n, .03);
  lamps.forEach((lamp, i) => { into[i] += direct(s, p, n, EYE, lamp, skin, rough, roll); });
  // Once thrown back: any way around the one it faces, as often as a matt skin sends it there.
  const [a, b] = [2 * Math.PI * roll(), 2 * roll() - 1];
  const ring = Math.sqrt(1 - b * b);
  const w: V = [n[0] + ring * Math.cos(a), n[1] + ring * Math.sin(a), n[2] + b];
  const len = Math.hypot(...w) || 1;
  const d: V = [w[0] / len, w[1] / len, w[2] / len];
  const u = meet(s, p, d, 40);
  if (u > 0) {
    const q = at(p, d, u);
    const m = facing(s, ...q).n;
    const back: V = [-d[0], -d[1], -d[2]];
    lamps.forEach((lamp, i) => { into[i] += skin.albedo * direct(s, at(q, m, .03), m, back, lamp, skin, skin.rough, roll); });
  }
  return true;
}
