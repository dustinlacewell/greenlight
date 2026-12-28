/** How they think: what they quarrel about now, in their own words, then the shelves of their notes. */
import type { Thinking } from '../../../server/departments/shapes.ts';
import type { Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { partRow } from '../names.ts';
import { Prose } from '../reading/Prose.tsx';
import { Waits } from '../Waits.tsx';
import { Shelves } from './Shelves.tsx';

export function ThinkingPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Thinking>(door.part(whose.id, 'thinking'));
  const got = asked.got;
  if (!got) return <Waits asked={asked} />;
  return (
    <>
      {got.argument && <section className="dp-argument"><h2>What they argue about now</h2><Prose text={got.argument.text} links={got.argument.links} whose={whose} ours /></section>}
      {!got.journal && <p className="dp-quiet">This department keeps no journal yet.</p>}
      {got.shelves.length ? <Shelves shelves={got.shelves} whose={whose} /> : <p className="nothing-yet">{partRow('thinking').empty}</p>}
    </>
  );
}
