/** Beneath the picture, or in a side at its left: every version of the shot, then its working material by subject; a card is pressed, and it plays large. */
import type { ReactNode } from 'react';
import { CardSet, useColumns, useInSight } from '../../room/Cards.tsx';
import { TALL } from '../../room/side.ts';
import type { Shelf as Lies, Thing } from './shelf.ts';

interface Props { shelf: Lies; chosen?: string; sideways: boolean; /** it has the height of the page */ side?: boolean; onOpen: (thing: Thing, second: number) => void; /** what lies behind the clips */ children?: ReactNode }

export function Shelf({ shelf: { versions, work }, chosen, sideways, side, onOpen, children }: Props) {
  const { shelf, columns } = useColumns(sideways);
  const set = { chosen, columns, onOpen };
  useInSight(shelf, chosen, sideways);
  return (
    <section className={`sp-shelf${side ? ' sp-side' : ''}`} ref={shelf} aria-label="Versions and working material" data-help="Versions and tests">
      {versions.length > 0 && <><h2>Versions</h2><CardSet things={versions} name="Versions" {...set} rows={side ? TALL : undefined} /></>}
      {work.length > 0 && <h2>Working material</h2>}
      {work.map(({ name, things }) => <div className="sp-subject" key={name}><h3>{name}</h3><CardSet things={things} name={name} {...set} /></div>)}
      {children}
    </section>
  );
}
