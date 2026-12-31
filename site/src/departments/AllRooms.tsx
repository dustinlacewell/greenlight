/** A large card for every department, or what a search through all of them found. */
import type { AllRooms as All, Row } from '../../server/departments/shapes.ts';
import { Blank } from '../screen/Blank.tsx';
import { Face } from '../screen/Face.tsx';
import { PartHead } from '../ui/PartHead.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { roomAt } from './address.ts';
import { door, useDoor } from './data.ts';
import { DeptFace } from './DeptFace.tsx';
import { Go } from './Go.tsx';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { mediaOfPic } from './shot-of.ts';
import { useStands, useStepUp } from './useStands.ts';
import { Waits } from './Waits.tsx';

const One = ({ d }: { d: Row }) => (
  <li>
    <Go to={roomAt(d.id)} className="ed-card dp-card" title={d.question}>
      {d.picture ? <i><Face film={mediaOfPic(d.picture)} /></i> : <Blank>{d.name}</Blank>}
      {d.picture && <b>{d.face && <DeptFace face={d.face} />}{d.name}</b>}
      {d.question && <span>{d.question}</span>}
    </Go>
  </li>
);

const Cards = ({ all }: { all: All }) => (
  all.rows.length ? <ul className="ed-set dp-cards">{all.rows.map((d) => <One key={d.id} d={d} />)}</ul> : <p className="part-none">No department of this film has written a page yet.</p>
);

export function AllRooms({ name }: { name: string }) {
  const stands = useStands();
  const { words } = stands;
  const phone = usePhone();
  useStepUp(stands);
  const asked = useDoor<All>(door.list);
  return (
    <>
      <PartHead name={name} count={(!words && asked.got?.rows.length) || undefined}>{phone && <SearchField words={words} label="Search all they know" />}</PartHead>
      {words ? <Results words={words} of="the whole house" /> : asked.got ? <Cards all={asked.got} /> : <Waits asked={asked} />}
    </>
  );
}
