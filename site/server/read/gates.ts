import { readGates as gatesOf, type Gate as Line } from '../../../core/formats/gates.ts';
import type { Read } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';

/** A gate of departments/production/open/gates.md, with its time as a number. */
export interface Gate extends Line { ts: number }

export function readGates(text: string, now = new Date()): Read<Gate> {
  const { items, bad } = gatesOf(text);
  return { items: items.map((g) => ({ ...g, ts: stamp(g.at, now) })), bad };
}
