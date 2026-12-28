/** Handbook, techniques, masters: pages on their shelves. */
import type { Shelves as Got } from '../../../server/departments/shapes.ts';
import type { Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { Shelves } from './Shelves.tsx';

export function BookPart({ part, whose }: { part: 'handbook' | 'techniques' | 'masters'; whose: Whose }) {
  const asked = useDoor<Got>(door.part(whose.id, part));
  if (!asked.got) return <Waits asked={asked} />;
  return asked.got.shelves.length ? <Shelves shelves={asked.got.shelves} whose={whose} /> : <p className="nothing-yet">{partRow(part).empty}</p>;
}
