/** One hand that draws rows of a take. */
import { parentPort, workerData } from 'node:worker_threads';
import { BARE, LAMPS, SHEETS, type Take } from './sheets.ts';
import { dice, look } from './trace.ts';

export interface Order { sheet: number; take: number; row: number; /** the same take is drawn once for all sheets that need it */ dots: number; looks: number }
export const takeOf = (o: Pick<Order, 'sheet' | 'take'>): Take => (o.sheet < 0 ? BARE : SHEETS[o.sheet].takes[o.take]);

/** A row of a take: for each dot what it gets of each lamp, and at the end how much of it is covered. */
export function row(o: Order): Float64Array {
  const { scene, seen, skin, window: [left, top, wide] } = takeOf(o);
  const [n, k] = [Math.round(wide * o.dots), LAMPS.length + 1];
  const out = new Float64Array(n * k);
  const side = Math.round(Math.sqrt(o.looks));
  for (let i = 0; i < n; i++) {
    const roll = dice(o.row * 4099 + i * 17 + 5);
    const sum = new Float64Array(LAMPS.length);
    let hits = 0;
    for (let a = 0; a < side; a++) for (let b = 0; b < side; b++) {
      const [sx, sy] = [left + (i + (a + roll()) / side) / o.dots, top + (o.row + (b + roll()) / side) / o.dots];
      if (look(scene, seen, sx, sy, LAMPS, skin, roll, sum)) hits++;
    }
    for (let l = 0; l < LAMPS.length; l++) out[i * k + l] = hits ? sum[l] / hits : 0;
    out[i * k + LAMPS.length] = hits / (side * side);
  }
  return out;
}
if (parentPort && (workerData as { draws?: boolean })?.draws) parentPort.on('message', (o: Order) => { const r = row(o); parentPort!.postMessage({ o, r }, [r.buffer as ArrayBuffer]); });
