/** The parts of a department and the fields of the research, as rows for the column at the left (ui/Column.tsx). */
import { useEffect, useRef } from 'react';
import type { FieldName, Fields as Got, Room } from '../../server/departments/shapes.ts';
import { SayOn } from '../things/SayOn.tsx';
import { Column, type ColumnRow } from '../ui/Column.tsx';
import { DEPARTMENTS, fieldAt, frontAt, roomAt, type At } from './address.ts';
import { door, useDoor } from './data.ts';
import { Go } from './Go.tsx';
import { PARTS } from './names.ts';
import { SearchField } from './SearchField.tsx';
import { useStands } from './useStands.ts';

export function Fields({ fields, on, dept }: { fields: FieldName[]; on?: string; dept?: string }) {
  const list = useRef<HTMLUListElement>(null);
  // Forty-three do not fit: the one that is open is never below the edge.
  useEffect(() => { if (on) list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [on]);
  return (
    <ul className="col-sub" ref={list}>
      {fields.map((f) => <li key={f.id}><Go to={fieldAt(f.id, dept)} aria-current={on === f.id ? 'page' : undefined}><span>{f.name}</span><small>{f.pages}</small></Go></li>)}
    </ul>
  );
}

const fieldIn = (at: At) => (at.part === 'research' ? at.rest.split('/')[0] : '');

/** All fields, below "What we know" in the Library. */
export function KnownFields() {
  const { at } = useStands();
  const fields = useDoor<Got>(door.research).got?.fields;
  return fields ? <Fields fields={fields} on={fieldIn(at)} /> : null;
}

/** On a phone they are the first page of a department, and its front is one of them. */
export const partRows = (room: Room, phone = false): ColumnRow[] =>
  PARTS.map(({ id, name }) => ({ id, name, to: phone && id === 'who' ? frontAt(room.id) : roomAt(room.id, id), count: id === 'who' ? undefined : room.counts[id] }));

export function RoomSide({ room, at, words }: { room: Room; at: At; words: string }) {
  const field = fieldIn(at);
  const rows = partRows(room).map((r) => (r.id === 'research' && at.part === 'research' && !words ? { ...r, under: <Fields fields={room.fields} on={field} dept={room.id} /> } : r));
  return (
    <Column name={room.name} by={Go} rows={rows} on={words || field ? undefined : at.part} up={<Go to={DEPARTMENTS} className="col-up">‹ Departments</Go>}
      search={<SearchField dept={room.id} words={words} label="Search all of this" />} foot={<SayOn thing={room.id} />} help="Everything this department keeps. Press a part to open it beside this." />
  );
}
