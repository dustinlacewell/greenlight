/** The fresh lines over the ones that were read before; each once, and as it is told now. Pure. */
import type { Line } from '../../shared/effort.ts';

export function joined(fresh: Line[], held: Line[]): Line[] {
  const have = new Set(fresh.map((l) => l.key));
  return [...fresh, ...held.filter((l) => !have.has(l.key))].sort((a, b) => b.ts - a.ts);
}
