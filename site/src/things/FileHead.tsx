/** By whom an opened file is, for which shot, and when it was made: one quiet line over the box. */
import type { ReactNode } from 'react';
import type { Around } from '../../shared/history.ts';
import { roomAt } from '../departments/address.ts';
import { when } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';

/** "The first boat, by Light" */
export const madeFor = (a?: Around): string | undefined => (a?.place ? `${a.place.name}${a.who ? `, by ${a.who}` : ''}` : a?.who && `By ${a.who}`);

export function FileHead({ of, made, lead }: { of?: Around; made: number; lead?: ReactNode }) {
  const { who, dept, place } = of ?? {};
  const at = of?.made ?? made;
  const by = who || place;
  if (!by && !(at > 0) && !lead) return null;
  return (
    <div className="tk-head">
      {(by || at > 0) && (
        <p>
          {who && <>By {dept ? <Link to={roomAt(dept.id)}>{dept.name}</Link> : who}</>}{who && place && ', for '}{!who && place && 'For '}{place && (place.to ? <Link to={place.to}>{place.name}</Link> : place.name)}
          {by && at > 0 && ' · '}{at > 0 && <time dateTime={new Date(at).toISOString()}>Made {when(at)}</time>}
        </p>
      )}
      {lead}
    </div>
  );
}
