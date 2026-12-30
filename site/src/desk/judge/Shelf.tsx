/** Beneath the picture: the options of a choice, what waits, and what was judged. */
import type { ReactNode } from 'react';
import { CardSet, useColumns, useInSight } from '../../room/Cards.tsx';
import type { Lying } from '../../room/lying.ts';

type Open = (one: Lying, second: number) => void;
/** `chosen`: the one on the screen */
interface Row { things: Lying[]; chosen?: string; onOpen: Open }
/** `side`: it has the height of the page, and one or two cards beside each other. */
interface Props { options?: Row; waiting?: Row; judged?: Row; sideways?: boolean; side?: boolean }
/** rows of what was judged, in a side */
const TALL = 8;

const Part = ({ name, title, children }: { name: string; title: ReactNode; children: ReactNode }) => <section className={`jd-part is-${name}`}><h2>{title}</h2>{children}</section>;

export function Shelf({ options, waiting, judged, sideways = false, side }: Props) {
  const { shelf, columns } = useColumns(sideways);
  useInSight(shelf, options?.chosen ?? waiting?.chosen ?? judged?.chosen, sideways);
  const [name, help] = waiting ? ['What waits and what was judged', 'Waiting and judged'] : ['Options', 'Options'];
  return (
    <section className={`sp-shelf${side ? ' jd-side' : ''}`} ref={shelf} aria-label={name} data-help={help}>
      {options && <Part name="options" title="Options"><CardSet name="Options" {...options} columns={columns} whole /></Part>}
      {!!waiting?.things.length && <Part name="waiting" title={<>Waits for you <span>{waiting.things.length}</span></>}><CardSet name="Waits for you" {...waiting} columns={columns} whole={side} /></Part>}
      {!!judged?.things.length && <Part name="judged" title="Judged"><CardSet name="Judged" {...judged} columns={columns} rows={side ? TALL : undefined} /></Part>}
    </section>
  );
}
