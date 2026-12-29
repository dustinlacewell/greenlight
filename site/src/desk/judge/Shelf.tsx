/** Beneath the picture: the options of a choice, what waits, and what was judged. */
import type { ReactNode } from 'react';
import { CardSet, useColumns, useInSight } from '../../room/Cards.tsx';
import type { Lying } from '../../room/lying.ts';

type Open = (one: Lying, second: number) => void;
/** `chosen`: the one on the screen */
interface Row { things: Lying[]; chosen?: string; onOpen: Open }
interface Props { options?: Row; waiting: Row; judged: Row; sideways: boolean }

const Part = ({ name, title, children }: { name: string; title: ReactNode; children: ReactNode }) => <section className={`jd-part is-${name}`}><h2>{title}</h2>{children}</section>;

export function Shelf({ options, waiting, judged, sideways }: Props) {
  const { shelf, columns } = useColumns(sideways);
  useInSight(shelf, options?.chosen ?? waiting.chosen ?? judged.chosen, sideways);
  const count = waiting.things.length;
  return (
    <section className="sp-shelf" ref={shelf} aria-label="What waits and what was judged" data-help="What waits for your word, and what you judged. Press one to see it large.">
      {options && <Part name="options" title="Pick one"><CardSet name="Pick one" {...options} columns={columns} whole /></Part>}
      {count > 0 && <Part name="waiting" title={<>Waits for you <span>{count}</span></>}><CardSet name="Waits for you" {...waiting} columns={columns} /></Part>}
      {judged.things.length > 0 && <Part name="judged" title="Judged"><CardSet name="Judged" {...judged} columns={columns} /></Part>}
    </section>
  );
}
