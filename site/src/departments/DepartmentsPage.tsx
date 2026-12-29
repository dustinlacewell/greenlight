/**
 * The departments: all of them as cards with the lists they keep together (House.tsx), and behind each card its workshop. On the desk its parts stand in the column at the
 * left and the one that is open beside them; on a phone the parts come first. The address says all of it (address.ts).
 */
import type { Room as Dept } from '../../server/departments/shapes.ts';
import { crewShelfAt, type PartProps } from '../desk/shelves.ts';
import { SayOn } from '../things/SayOn.tsx';
import { Room, Rows } from '../ui/Column.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { Crumbs } from './Crumbs.tsx';
import { door, useDoor } from './data.ts';
import { Go } from './Go.tsx';
import { House } from './House.tsx';
import { RoomMain, whoseOf } from './Main.tsx';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { partRows, RoomSide } from './Side.tsx';
import { useStands, useStepUp, type Stands } from './useStands.ts';
import { Waits } from './Waits.tsx';
import './departments.css';
import './reading/reading.css';

/** A phone's first page of a department: its name, the search through all of it, and its parts. */
const PhoneHome = ({ room, words }: { room: Dept; words: string }) => (
  <>
    {!words && <header className="dp-home" data-title={room.name}><h1>{room.name}</h1>{room.question && <p>{room.question}</p>}</header>}
    <SearchField key="search" dept={room.id} words={words} label="Search all of this" />
    {!words && <><Rows rows={partRows(room, true)} by={Go} /><div className="dp-say"><SayOn thing={room.id} /></div></>}
  </>
);

function OneRoom({ at, words, url, front, phone }: Stands & { phone: boolean }) {
  const asked = useDoor<Dept>(door.room(at.dept!));
  const room = asked.got;
  const home = phone && at.part === 'who' && !front;
  const crumbs = <Crumbs at={at} room={room} words={words} phone={phone} front={phone && front} />;
  if (!room) return <Room at={url}><div className="dp">{crumbs}<Waits asked={asked} none="There is no such department." /></div></Room>;
  return (
    <Room at={url} side={phone ? undefined : <RoomSide room={room} at={at} words={words} />}>
      <div className="dp">
        {crumbs}
        {home && <PhoneHome room={room} words={words} />}
        {words ? <Results words={words} dept={room.id} whose={whoseOf(room)} of={room.name} /> : !home && <RoomMain room={room} at={at} />}
      </div>
    </Room>
  );
}

function OneDepartment() {
  const stands = useStands();
  useStepUp(stands);
  return <OneRoom key={stands.at.dept} {...stands} phone={usePhone()} />;
}

export function DepartmentsPage(props: PartProps) {
  const { route } = props;
  const on = crewShelfAt(route);
  return route.view === 'departments' && route.id && !on ? <OneDepartment /> : <House {...props} on={on} />;
}
