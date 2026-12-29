/** The way back to where one was, and on a phone the way up, on every page. */
import type { Room } from '../../server/departments/shapes.ts';
import { LIBRARY } from '../library/address.ts';
import { DEPARTMENTS, fieldAt, RESEARCH, roomAt, type At } from './address.ts';
import { Go, cameFrom } from './Go.tsx';
import { KNOWN, partRow } from './names.ts';

const readable = (id: string) => (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('-', ' ');

/** The steps above the page, the uppermost first. Pure. */
export function stepsOf(at: At, room: Pick<Room, 'id' | 'name' | 'fields'> | undefined, words: string, nameOf = readable): { to: string; name: string }[] {
  const out = [at.part === 'research' && !at.dept ? { to: LIBRARY, name: 'Library' } : { to: DEPARTMENTS, name: 'Departments' }];
  if (at.dept && (at.part !== 'who' || words)) out.push({ to: roomAt(at.dept), name: room?.name ?? nameOf(at.dept) });
  if (at.part === 'research' && !at.dept && (at.rest || words)) out.push({ to: RESEARCH, name: KNOWN });
  if (words) return out;
  if (at.dept && at.rest) out.push({ to: roomAt(at.dept, at.part), name: partRow(at.part as 'who').name });
  if (at.part === 'research' && at.rest.includes('/')) {
    const field = at.rest.split('/')[0];
    out.push({ to: fieldAt(field, at.dept), name: room?.fields.find((f) => f.id === field)?.name ?? nameOf(field) });
  }
  return out;
}

interface Props { at: At; room?: Room; words: string; nameOf?: (id: string) => string; phone: boolean; /** the step above is its own parts */ front?: boolean }

export function Crumbs({ at, room, words, nameOf, phone, front }: Props) {
  const came = cameFrom();
  const all = [...stepsOf(at, room, words, nameOf), ...(front && room ? [{ to: roomAt(room.id), name: room.name }] : [])];
  // On the desk all of them stand in the column at the left, always; a phone goes one step back.
  const up = phone ? all.at(-1) : undefined;
  const back = came && !all.some((s) => s.name === came) && came !== room?.name;
  if (!up && !back) return null;
  return (
    <div className="dp-crumbs">
      {up && <Go to={up.to} className="col-back">{up.name}</Go>}
      {/* The step above is named already: only another page is worth its own way back. */}
      {back && <button type="button" className="dp-back" onClick={() => history.back()}>‹ Back to {came}</button>}
    </div>
  );
}
