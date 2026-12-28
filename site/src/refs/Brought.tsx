/** What was brought for a scene or a shot: the rows and the way to bring more. */
import type { State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { Link } from '../ui/Link.tsx';
import { RefList } from './RefList.tsx';

/** What was brought for a scene or a shot, and the way to bring more. */
export function BroughtRows({ film, index, thing, steering, to }: { film: State; index: Index; thing: string; steering: Steering; to: string }) {
  const ids = index.within(thing);
  const rows = film.references.filter((r) => ids?.has(r.thing));
  return (
    <>
      <RefList references={rows} index={index} here={thing} steering={steering} />
      <Link className="button" to={to}>Add a picture or a link</Link>
    </>
  );
}

/** On the page of a scene or a shot: what was brought for it, and the way to bring more. */
export function Brought(props: { film: State; index: Index; thing: string; steering: Steering }) {
  return (
    <section className="references">
      <h3>What you showed us</h3>
      <BroughtRows {...props} to={`/words/showed?to=${props.thing}`} />
    </section>
  );
}
