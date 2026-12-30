/** A row of small lamps: so many are lit as is used, and a mark stands where an even pace would be. */
import type { CSSProperties } from 'react';
import { litOf } from './meter.ts';

interface Props { /** of a hundred */ used: number; mark?: number; many?: number; label: string }
export function Meter({ used, mark, many = 10, label }: Props) {
  const lit = litOf(used, many);
  return (
    <span className="meter" role="img" aria-label={label} style={{ '--mark': mark === undefined ? undefined : `${Math.min(98, Math.max(2, mark))}%` } as CSSProperties}>
      {lit.map((l, i) => <i key={i} style={{ '--much': l } as CSSProperties} />)}
      {mark !== undefined && <b />}
    </span>
  );
}
