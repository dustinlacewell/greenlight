/** Beneath the picture: every version of the shot, then its working material by subject; a card is pressed, and it plays large. */
import type { ReactNode } from 'react';
import { CardSet, useColumns, useInSight } from '../../room/Cards.tsx';
import type { Shelf as Lies, Thing } from './shelf.ts';

interface Props { shelf: Lies; chosen?: string; sideways: boolean; onOpen: (thing: Thing, second: number) => void; /** what lies behind the clips */ children?: ReactNode }

export function Shelf({ shelf: { versions, work }, chosen, sideways, onOpen, children }: Props) {
  const { shelf, columns } = useColumns(sideways);
  const set = { chosen, columns, onOpen };
  useInSight(shelf, chosen, sideways);
  return (
    <section className="sp-shelf" ref={shelf} aria-label="Versions and working material" data-help="Every version of this shot, and what was made on the way to it. Press one to see it large.">
      {versions.length > 0 && <><h2>Versions</h2><CardSet things={versions} name="Versions" {...set} /></>}
      {work.length > 0 && <h2>Working material</h2>}
      {work.map(({ name, things }) => <div className="sp-subject" key={name}><h3>{name}</h3><CardSet things={things} name={name} {...set} /></div>)}
      {children}
    </section>
  );
}
