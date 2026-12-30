/**
 * Beneath the picture, or in a side at its left: every version, then what it is made with and what uses it, and folded at the foot the tests by
 * subject; a card is pressed, and it plays large.
 */
import type { ReactNode } from 'react';
import { CardSet, useColumns, useInSight } from '../../room/Cards.tsx';
import { TALL } from '../../room/side.ts';
import { Folded } from '../../ui/Folded.tsx';
import type { Shelf as Lies, Thing } from './shelf.ts';

interface Props { shelf: Lies; chosen?: string; sideways: boolean; /** it has the height of the page */ side?: boolean; onOpen: (thing: Thing, second: number) => void; /** between the versions and the tests */ links?: ReactNode; /** what lies behind the clips */ children?: ReactNode }

export function Shelf({ shelf: { versions, work }, chosen, sideways, side, onOpen, links, children }: Props) {
  const { shelf, columns } = useColumns(sideways);
  const set = { chosen, columns, onOpen };
  useInSight(shelf, chosen, sideways);
  const tests = work.reduce((n, s) => n + s.things.length, 0);
  const holds = work.some((s) => s.things.some((t) => t.media.path === chosen));
  /** A lone subject that is called as the fold is needs no head of its own. */
  const headed = work.length > 1 || work[0]?.name !== 'Tests';
  return (
    <section className={`sp-shelf${side ? ' sp-side' : ''}`} ref={shelf} aria-label="Versions and tests" data-help="Versions and tests">
      {versions.length > 0 && <><h2>Versions</h2><CardSet things={versions} name="Versions" {...set} rows={side ? TALL : undefined} /></>}
      {links}
      {tests > 0 && (
        <div className="sp-tests">
          <Folded title="Tests" note={String(tests)} holds={holds}>
            {work.map(({ name, things }) => <div className="sp-subject" key={name}>{headed && <h3>{name}</h3>}<CardSet things={things} name={name} {...set} /></div>)}
          </Folded>
        </div>
      )}
      {children}
    </section>
  );
}
