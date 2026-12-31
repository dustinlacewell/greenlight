/** The way back to where one was, and on a phone the way up, on every page. */
import type { Room } from '../../server/departments/shapes.ts';
import { DEPARTMENTS, fieldAt, keepsAt, RESEARCH, roomAt, type At } from './address.ts';
import { Go, cameFrom } from './Go.tsx';
import { KEEPS, KNOWN, partRow } from './names.ts';

const readable = (id: string) => (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('-', ' ');

/** The steps above the page, the uppermost first. Pure. */
export function stepsOf(at: At, room: Pick<Room, 'id' | 'name' | 'fields'> | undefined, words: string, nameOf = readable): { to: string; name: string }[] {
  const out = [{ to: DEPARTMENTS, name: 'Departments' }];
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

interface Props { at: At; room?: Room; words: string; nameOf?: (id: string) => string; phone: boolean; /** the list of its parts stands */ keeps?: boolean }

export function Crumbs({ at, room, words, nameOf, phone, keeps }: Props) {
  const came = cameFrom();
  const steps = stepsOf(at, room, words, nameOf);
  // A phone has the list of the parts between the feed and each of them.
  const list = phone && at.dept && (words ? undefined : keeps ? { to: roomAt(at.dept), name: room?.name ?? '' } : at.part !== 'who' && !at.rest ? { to: keepsAt(at.dept), name: KEEPS } : undefined);
  const all = list ? [...steps, list] : steps;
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
