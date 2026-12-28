/** What they say to the others, in their own words, by day. The orders they were given stand behind a press, on a page of their own. */
import { useState } from 'react';
import type { Saying, Talks } from '../../../server/departments/shapes.ts';
import { TalkRows } from '../../desk/studio/TalkRows.tsx';
import { address } from '../../route.ts';
import { pageOf, talkThing, withThing } from '../../things/thing.ts';
import { day } from '../../ui/format.ts';
import { roomAt, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { ORDERS, partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { OneSaying } from './Sayings.tsx';

const FIRST = 12;

function Days({ says }: { says: Saying[] }) {
  const [most, setMost] = useState(FIRST);
  const some = says.slice(0, most);
  const days = [...new Set(some.map((s) => s.day))];
  return (
    <div className="dp-says">
      {days.map((d) => {
        const own = some.filter((s) => s.day === d);
        return <section key={d}><h2>{day(own[0].to)}</h2>{own.map((s) => <OneSaying key={`${s.row}|${s.to}`} says={s} />)}</section>;
      })}
      {most < says.length && <button type="button" onClick={() => setMost(most + FIRST)}>Show older</button>}
    </div>
  );
}

export function TalksPart({ whose, orders }: { whose: Whose; orders?: boolean }) {
  const asked = useDoor<Talks>(door.part(whose.id, 'talks'));
  if (!asked.got) return <Waits asked={asked} />;
  const { says, orders: given } = asked.got;
  if (orders) return given.length ? <TalkRows talks={given} at={(path) => withThing(pageOf(address()), talkThing(path))} /> : <p className="nothing-yet">No orders yet.</p>;
  return (
    <>
      {says.length ? <Days says={says} /> : <p className="nothing-yet">{given.length ? 'They have not spoken with the others yet.' : partRow('talks').empty}</p>}
      {given.length > 0 && <p className="dp-orders"><Go to={roomAt(whose.id, 'talks', 'orders')}>{ORDERS} ({given.length})</Go></p>}
    </>
  );
}
