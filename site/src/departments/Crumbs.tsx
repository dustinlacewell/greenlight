/** Where one stands, and the way back to where one was. On a phone it is the only way up, so it stands on every page. */
import type { Room } from '../../server/departments/shapes.ts';
import { DEPARTMENTS, fieldAt, RESEARCH, roomAt, type At } from './address.ts';
import { Go, cameFrom } from './Go.tsx';
import { partRow } from './names.ts';

const readable = (id: string) => (id.charAt(0).toUpperCase() + id.slice(1)).replaceAll('-', ' ');

/** The steps above the page, the uppermost first. Pure. */
export function stepsOf(at: At, room: Pick<Room, 'id' | 'name' | 'fields'> | undefined, words: string, nameOf = readable): { to: string; name: string }[] {
  const out = [{ to: DEPARTMENTS, name: 'Departments' }];
  if (at.dept && (at.part !== 'who' || words)) out.push({ to: roomAt(at.dept), name: room?.name ?? nameOf(at.dept) });
  if (at.part === 'research' && !at.dept && (at.rest || words)) out.push({ to: RESEARCH, name: 'All research' });
  if (words) return out;
  if (at.dept && at.rest) out.push({ to: roomAt(at.dept, at.part), name: partRow(at.part as 'who').name });
  if (at.part === 'research' && at.rest.includes('/')) {
    const field = at.rest.split('/')[0];
    out.push({ to: fieldAt(field, at.dept), name: room?.fields.find((f) => f.id === field)?.name ?? nameOf(field) });
  }
  return out;
}

export function Crumbs({ at, room, words, nameOf, phone }: { at: At; room?: Room; words: string; nameOf?: (id: string) => string; phone: boolean }) {
  const came = cameFrom();
  // On the desk all departments and the one that is open are named at the left, always.
  const steps = stepsOf(at, room, words, nameOf).slice(phone ? 0 : 2);
  const back = came && !steps.some((s) => s.name === came) && (phone || (came !== 'Departments' && came !== room?.name));
  if (!steps.length && !back) return null;
  return (
    <div className="dp-crumbs">
      <nav aria-label="Where this stands">{steps.map((s) => <Go key={s.to} to={s.to}>{s.name}</Go>)}</nav>
      {/* The step above is named already: only another page is worth its own way back. */}
      {back && <button type="button" className="dp-back" onClick={() => history.back()}>‹ Back to {came}</button>}
    </div>
  );
}
