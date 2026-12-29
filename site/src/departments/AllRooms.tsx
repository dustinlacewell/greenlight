/** The first screen: a large card for every department, and below them the way to all they found out. */
import type { AllRooms as All, Row } from '../../server/departments/shapes.ts';
import { Blank } from '../screen/Blank.tsx';
import { Face } from '../screen/Face.tsx';
import { countOf } from '../ui/format.ts';
import { PartHead } from '../ui/PartHead.tsx';
import { RESEARCH, roomAt } from './address.ts';
import { door, useDoor } from './data.ts';
import { Go } from './Go.tsx';
import { KNOWN } from './names.ts';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { mediaOfPic } from './shot-of.ts';
import { Waits } from './Waits.tsx';

const One = ({ d }: { d: Row }) => (
  <li>
    <Go to={roomAt(d.id)} className="ed-card dp-card" title={d.question}>
      {d.picture ? <i><Face film={mediaOfPic(d.picture)} /></i> : <Blank>{d.name}</Blank>}
      {d.picture && <b>{d.name}</b>}
      {d.question && <span>{d.question}</span>}
    </Go>
  </li>
);

const Cards = ({ all }: { all: All }) => (
  <>
    {all.rows.length ? <ul className="ed-set dp-cards">{all.rows.map((d) => <One key={d.id} d={d} />)}</ul> : <p className="part-none">No department of this film has written a page yet.</p>}
    {all.fields > 0 && <Go to={RESEARCH} className="part-row dp-known"><b>{KNOWN}</b><span>{countOf(all.fields, 'field')}, {countOf(all.pages, 'page')}</span></Go>}
  </>
);

export function AllRooms({ words }: { words: string }) {
  const asked = useDoor<All>(door.list);
  return (
    <>
      <PartHead name="Departments"><SearchField words={words} label="Search everything they know" /></PartHead>
      {words ? <Results words={words} of="the whole house" /> : asked.got ? <Cards all={asked.got} /> : <Waits asked={asked} />}
    </>
  );
}
