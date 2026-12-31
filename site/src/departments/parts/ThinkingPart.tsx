/** How they think: what they can't do yet, what they try next and what they argue about now, then the shelves of their notes. */
import type { Thinking } from '../../../server/departments/shapes.ts';
import { roomAt, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { partRow } from '../names.ts';
import { Prose } from '../reading/Prose.tsx';
import { Waits } from '../Waits.tsx';
import { Quarrel } from './Quarrel.tsx';
import { Shelves } from './Shelves.tsx';
import './mind.css';

function Lacks({ of: { lacks, rung, journal }, whose }: { of: Thinking; whose: Whose }) {
  if (!lacks.length && !rung) return null;
  return (
    <section className="mind-lacks">
      {lacks.length > 0 && <div><h2>What they can’t do yet</h2><ol>{lacks.map((l) => <li key={l.name}><b>{l.name}</b><span>{l.says}</span></li>)}</ol></div>}
      {rung && <div className="mind-rung"><h2>What they try next</h2><p>{rung}</p>{journal && <Go to={roomAt(whose.id, 'thinking', 'journal')}>Read their journal</Go>}</div>}
    </section>
  );
}

export function ThinkingPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Thinking>(door.part(whose.id, 'thinking'));
  const got = asked.got;
  if (!got) return <Waits asked={asked} />;
  return (
    <>
      <div className="mind">
        <Lacks of={got} whose={whose} />
        {got.quarrel && <Quarrel of={got.quarrel} whose={whose} />}
        {got.argument && <section className="dp-argument"><h2>What they argue about now</h2><Prose text={got.argument.text} links={got.argument.links} whose={whose} ours /></section>}
      </div>
      {!got.journal && <p className="dp-quiet">This department keeps no journal yet.</p>}
      {got.shelves.length ? <Shelves shelves={got.shelves} whose={whose} /> : <p className="part-none">{partRow('thinking').empty}</p>}
    </>
  );
}
