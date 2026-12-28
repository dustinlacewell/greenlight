/** The way there, as the head of the main panel: "The film / Harbour / The quay", each part a link. */
import { Fragment } from 'react';
import { Link } from '../../ui/Link.tsx';

export interface Step { to: string; name: string }

export function Crumbs({ steps }: { steps: Step[] }) {
  return (
    <span className="crumbs">
      {steps.map((s, i) => (
        <Fragment key={s.to}>
          {i > 0 && <i>/</i>}
          <Link to={s.to} className={i === steps.length - 1 ? 'here' : ''}>{s.name}</Link>
        </Fragment>
      ))}
    </span>
  );
}
