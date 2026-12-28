/** The first screen: all departments as a list, and the door to all their research. */
import type { Doing as Did, Row, AllRooms as All } from '../../server/departments/shapes.ts';
import { thumbUrl } from '../api.ts';
import { AliveDot } from '../ui/AliveDot.tsx';
import { countOf, when } from '../ui/format.ts';
import { RESEARCH, roomAt } from './address.ts';
import { door, useDoor } from './data.ts';
import { Go } from './Go.tsx';
import { Results } from './Results.tsx';
import { SearchField } from './SearchField.tsx';
import { Waits } from './Waits.tsx';

/** What it is on: in plain words first how it stands, then the thing. */
export function Doing({ of }: { of?: Did }) {
  if (!of) return null;
  const how = of.kind === 'live' ? 'At work now' : of.kind === 'next' ? 'Next' : of.at ? `Last, ${when(of.at).replace('Yesterday', 'yesterday')}` : 'Last';
  return <span className="dp-doing"><small>{of.kind === 'live' && <AliveDot />}{how}</small>{of.says}</span>;
}

const One = ({ d }: { d: Row }) => (
  <li>
    <Go to={roomAt(d.id)} className="dp-row">
      <span className="dp-row-pic">{d.picture && <img src={thumbUrl(d.picture.path, d.picture.mtime, 240)} alt="" loading="lazy" />}</span>
      <b>{d.name}</b>
      <span className="dp-row-asks">{d.question}</span>
      <Doing of={d.doing} />
    </Go>
  </li>
);

export function AllRooms({ words }: { words: string }) {
  const asked = useDoor<All>(door.list);
  return (
    <div className="dp-list" data-title="Departments">
      <header>
        <h1>Departments</h1>
        <SearchField words={words} label="Search everything they know" />
        {asked.got && <Go to={RESEARCH}>All their research: {countOf(asked.got.fields, 'field')}, {countOf(asked.got.pages, 'page')}</Go>}
      </header>
      {words ? <Results words={words} of="the whole house" /> : asked.got ? <ul>{asked.got.rows.map((d) => <One key={d.id} d={d} />)}{!asked.got.rows.length && <li className="nothing-yet">No department of this film has written a page yet.</li>}</ul> : <Waits asked={asked} />}
    </div>
  );
}
