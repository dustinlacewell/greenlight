/** A plain bar: how much of something is used. `used` is of a hundred; missing, it is not known yet and the bar is dark. */
import type { CSSProperties } from 'react';

interface Props { used?: number; /** amber: they should know it now */ warns?: boolean; /** for who hears the page */ label: string }
export function Bar({ used, warns, label }: Props) {
  const much = Math.min(100, Math.max(0, used ?? 0));
  return (
    <span className={`bar${warns ? ' warns' : ''}`} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(much)}
      aria-valuetext={used === undefined ? 'not known yet' : `${Math.round(much)} %`}><i style={{ '--much': much / 100 } as CSSProperties} /></span>
  );
}
