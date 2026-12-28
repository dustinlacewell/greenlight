/** Whether an effort needs their word. Only a card that lies in Judge says so: what the crew's page says of it may be old. Pure. */
import type { EffortRow } from '../../shared/effort.ts';

/** `open`: the keys of the cards that are in Judge now. */
export function standing(row: EffortRow, open: ReadonlySet<string>): EffortRow {
  const waits = row.waits.filter((key) => open.has(key));
  if (waits.length) return { ...row, waits, state: 'you' };
  return { ...row, waits, state: row.state !== 'you' ? row.state : row.hands.length ? 'working' : 'paused' };
}
