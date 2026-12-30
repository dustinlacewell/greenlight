import { readSent as linesOf, type Sent as Line } from '../../../core/formats/sent.ts';
import type { Read } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';

/** A line of verdicts/sent.md, with its time as a number. */
export interface Sent extends Line { ts: number }

export function readSent(text: string): Read<Sent> {
  const { items, bad } = linesOf(text);
  return { items: items.map((s) => ({ ...s, ts: stamp(s.at) })), bad };
}
