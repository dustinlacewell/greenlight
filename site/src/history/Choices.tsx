/** The choices above a day: which shot, which department, and in Media what kind. */
import type { HistoryDept, HistoryPlace } from '../../shared/history.ts';
import { go } from '../route.ts';
import { historyAt, type At } from './address.ts';
import { groupsOf } from './words.ts';

interface Props { at: At; places: HistoryPlace[]; depts: HistoryDept[] }
const pick = (at: At, change: Partial<At>) => go(historyAt({ ...at, ...change, row: undefined, message: undefined }), true);

export function Choices({ at, places, depts }: Props) {
  return (
    <div className={`hy-choices${at.media ? ' three' : ''}`}>
      <select aria-label="Which shot" value={at.shot ?? ''} onChange={(e) => pick(at, { shot: e.target.value || undefined })}>
        <option value="">All shots</option>
        {groupsOf(places).map((g) => (g.places.length === 1 ? <option key={g.places[0].id} value={g.places[0].id}>{g.name}</option> : (
          <optgroup key={g.places[0].id} label={g.name}>{g.places.map((p, i) => <option key={p.id} value={p.id}>{i ? p.name : `${p.name}, all`}</option>)}</optgroup>
        )))}
      </select>
      <select aria-label="Which department" value={at.dept ?? ''} onChange={(e) => pick(at, { dept: e.target.value || undefined })}>
        <option value="">All departments</option>
        {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      {at.media && (
        <select aria-label="Which kind" value={at.kind ?? ''} onChange={(e) => pick(at, { kind: (e.target.value || undefined) as At['kind'] })}>
          <option value="">All kinds</option>
          <option value="image">Pictures</option>
          <option value="video">Films</option>
          <option value="audio">Sounds</option>
        </select>
      )}
    </div>
  );
}

/** Nothing of the day is of what was chosen. */
export const NothingChosen = ({ at }: { at: At }) => (
  <p className="hy-none">Nothing of this day fits your choice. <button type="button" onClick={() => pick(at, { shot: undefined, dept: undefined, kind: undefined })}>Show all of it</button></p>
);
