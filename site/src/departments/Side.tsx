/** The left region: whose workshop this is, the search through all of it, and its shelves with what each holds. */
import { useEffect, useRef } from 'react';
import type { FieldName, Room } from '../../server/departments/shapes.ts';
import { SayOn } from '../things/SayOn.tsx';
import { DEPARTMENTS, fieldAt, RESEARCH, roomAt, type At } from './address.ts';
import { Go } from './Go.tsx';
import { PARTS } from './names.ts';
import { SearchField } from './SearchField.tsx';

export function Fields({ fields, on, dept }: { fields: FieldName[]; on?: string; dept?: string }) {
  const list = useRef<HTMLUListElement>(null);
  // Forty-three do not fit: the one that is open is never below the edge.
  useEffect(() => { if (on) list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [on]);
  return (
    <ul className="dp-fields" ref={list}>
      {fields.map((f) => <li key={f.id}><Go to={fieldAt(f.id, dept)} aria-current={on === f.id ? 'page' : undefined}><span>{f.name}</span><small>{f.pages}</small></Go></li>)}
    </ul>
  );
}

/** The parts, one below the other; the fields stand under Research while one is in it. */
export function Parts({ room, at, searching }: { room: Room; at?: At; searching?: boolean }) {
  const field = at?.part === 'research' ? at.rest.split('/')[0] : '';
  return (
    <ul className="dp-parts">
      {PARTS.map(({ id, name }) => {
        const count = id === 'who' ? undefined : room.counts[id];
        const on = !searching && at?.part === id && !(id === 'research' && field);
        return (
          <li key={id}>
            <Go to={roomAt(room.id, id)} aria-current={on ? 'page' : undefined} className={count === 0 ? 'none' : ''}><span>{name}</span>{count !== undefined && <small>{count}</small>}</Go>
            {id === 'research' && at?.part === 'research' && !searching && <Fields fields={room.fields} on={field} dept={room.id} />}
          </li>
        );
      })}
    </ul>
  );
}

export function RoomSide({ room, at, words }: { room: Room; at: At; words: string }) {
  return (
    <nav className="dp-side" aria-label={room.name}>
      <Go to={DEPARTMENTS} className="dp-up">‹ Departments</Go>
      <h2>{room.name}</h2>
      <SearchField dept={room.id} words={words} label="Search all of this" />
      <Parts room={room} at={at} searching={!!words} />
      <div className="dp-say"><SayOn thing={room.id} /></div>
    </nav>
  );
}

export function ResearchSide({ fields, on, words }: { fields?: FieldName[]; on: string; words: string }) {
  return (
    <nav className="dp-side" aria-label="All research">
      <Go to={DEPARTMENTS} className="dp-up">‹ Departments</Go>
      <h2><Go to={RESEARCH}>All research</Go></h2>
      <SearchField words={words} label="Search everything" />
      {fields && <Fields fields={fields} on={on} />}
    </nav>
  );
}
