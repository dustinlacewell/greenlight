/**
 * The departments: all of them as cards with the lists they keep together (House.tsx), and behind each card its feed and its workshop. On the desk its parts stand in the
 * column at the left and the one that is open beside them; on a phone its feed comes first, and leads to them. The address says all of it (address.ts).
 */
import type { Room as Dept } from '../../server/departments/shapes.ts';
import { crewShelfAt, type PartProps } from '../desk/shelves.ts';
import { SayOn } from '../things/SayOn.tsx';
import { Room, Rows } from '../ui/Column.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { keepsAt } from './address.ts';
import { Crumbs } from './Crumbs.tsx';
import { door, useDoor } from './data.ts';
import { Go } from './Go.tsx';
import { House } from './House.tsx';
import { RoomMain, whoseOf } from './Main.tsx';
import { KEEPS } from './names.ts';
import { Profile } from './profile/Profile.tsx';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { partRows, RoomSide } from './Side.tsx';
import { useStands, useStepUp, type Stands } from './useStands.ts';
import { Waits } from './Waits.tsx';
import './departments.css';
import './reading/reading.css';

/** On a phone the parts have a page of their own: the search through all of it, and their names. */
const Keeps = ({ room, words }: { room: Dept; words: string }) => (
  <>
    {!words && <header className="dp-home" data-title={KEEPS}><h1>{KEEPS}</h1></header>}
    <SearchField key="search" dept={room.id} words={words} label="Search all of this" rests={keepsAt(room.id)} />
    {!words && <><Rows rows={partRows(room).filter((r) => r.id !== 'who')} by={Go} /><div className="dp-say"><SayOn thing={room.id} /></div></>}
  </>
);

function OneRoom({ at, words, url, keeps, day, phone }: Stands & { phone: boolean }) {
  const asked = useDoor<Dept>(door.room(at.dept!));
  const room = asked.got;
  const list = phone && at.part === 'who' && (keeps || !!words);
  const crumbs = <Crumbs at={at} room={room} words={words} phone={phone} keeps={keeps} />;
  if (!room) return <Room at={url}><div className="dp">{crumbs}<Waits asked={asked} none="There is no such department." /></div></Room>;
  const profile = at.part === 'who' && !words && !list;
  return (
    <Room at={url} side={phone ? undefined : <RoomSide room={room} at={at} words={words} />} free={profile}>
      {profile ? <Profile room={room} from={day} up={phone && crumbs} keeps={phone && <Go to={keepsAt(room.id)} className="pf-keeps">{KEEPS}</Go>} /> : (
        <div className="dp">
          {crumbs}
          {list && <Keeps room={room} words={words} />}
          {words ? <Results words={words} dept={room.id} whose={whoseOf(room)} of={room.name} /> : !list && <RoomMain room={room} at={at} />}
        </div>
      )}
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
