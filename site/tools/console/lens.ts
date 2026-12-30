/** The lit lamp of a key: how much of its light is seen at each dot, of the slit itself and of the skin that lies around it. Pure but for its dice. */
import { shown } from './light.ts';
import { COS, facing, type V } from './solid.ts';
import { LENS, GRAIN, MOULD } from './sheets.ts';
import { EYE, dice, gives } from './trace.ts';

const FLAT = { cap: { hx: 60, hy: 60, corner: 1, top: 0, lean: 0, edge: .5 }, hole: { hx: 80, hy: 80, corner: 1, floor: -20, lip: .1 }, grain: GRAIN };
/** how far a place is from the slit, less than 0 in it */
const off = (x: number, y: number): number => { const [w, h] = [LENS.wide / 2, LENS.high / 2]; return Math.hypot(Math.max(0, Math.abs(x) - w + 1.4), Math.max(0, Math.abs(y) - h + 1.4)) - 1.4; };

/** What the skin gives back of the slit, looked at `looks` times. */
function halo(x: number, y: number, looks: number, roll: () => number): number {
  const { n } = facing(FLAT, x + 40, y / COS + 3, 0);
  let sum = 0;
  for (let i = 0; i < looks; i++) {
    const to: V = [(roll() - .5) * LENS.wide - x, ((roll() - .5) * LENS.high - y) / COS, LENS.proud];
    const far2 = to[0] ** 2 + to[1] ** 2 + to[2] ** 2;
    const far = Math.sqrt(far2);
    // The slit shines to all sides, least along the skin.
    sum += gives(n, EYE, [to[0] / far, to[1] / far, to[2] / far], MOULD, MOULD.rough) / (far2 + .4);
  }
  return sum / looks * LENS.power * LENS.wide * LENS.high;
}
export function lens(dots: number, looks: number): { wide: number; high: number; share: Float64Array } {
  const [wide, high] = [(LENS.wide + 2 * LENS.room) * dots, (LENS.high + 2 * LENS.room) * dots];
  const roll = dice(11);
  const share = new Float64Array(wide * high);
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
    const [x, y] = [(i + .5) / dots - LENS.room - LENS.wide / 2, -((j + .5) / dots - LENS.room - LENS.high / 2)];
    const inside = Math.min(1, Math.max(0, .5 - off(x, y) * dots));
    // A little darker to its rim: the light sits behind the slit, not on it.
    const slit = .72 + .28 * Math.min(1, -Math.min(0, off(x, y)) / 1.1);
    const fade = Math.min(1, Math.max(0, (LENS.room - Math.max(0, off(x, y))) / 3));
    share[j * wide + i] = inside * slit + (1 - inside) * fade * shown(Math.min(1, halo(x, -y, looks, roll)));
  }
  return { wide, high, share };
}
