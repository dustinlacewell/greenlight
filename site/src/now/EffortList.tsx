/** The efforts in their groups, each with its head and how many there are. What is finished stays closed until it is asked for. */
import { useState } from 'react';
import type { EffortRow } from '../../shared/effort.ts';
import { Icon } from '../deck/icons.tsx';
import { AliveDot } from '../ui/AliveDot.tsx';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { effortAt } from './address.ts';
import { groupsOf, lastAt, type Group } from './words.ts';

const FINISHED = 10;

const Row = ({ row, chosen }: { row: EffortRow; chosen: boolean }) => (
  <li>
    <Link to={effortAt(row.id)} className={`effort-row${chosen ? ' on' : ''}`} aria-current={chosen ? 'page' : undefined}>
      {row.face ? <Thumb path={row.face.path} v={row.face.mtime} width={240} /> : <i className="no-face"><Icon name="queue" size={20} /></i>}
      <b>{row.name}</b>
      <time>{lastAt(row.at)}</time>
      <span>{row.now}</span>
    </Link>
  </li>
);

function Rows({ group, chosen }: { group: Group; chosen?: string }) {
  const done = group.state === 'done';
  const [open, setOpen] = useState(!done || group.rows.some((r) => r.id === chosen));
  const rows = done ? group.rows.slice(0, FINISHED) : group.rows;
  const name = <>{group.state === 'working' && <AliveDot />}{group.name}<i>{group.rows.length}</i></>;
  return (
    <section className={`effort-group is-${group.state}`}>
      <h2>{done ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{name}<em>{open ? 'Hide' : 'Show'}</em></button> : name}</h2>
      {open && <ul>{rows.map((r) => <Row key={r.id} row={r} chosen={r.id === chosen} />)}</ul>}
    </section>
  );
}

export const EffortList = ({ efforts, chosen }: { efforts: EffortRow[]; chosen?: string }) => (
  <nav className="effort-list" aria-label="All efforts" data-help="Everything we work on, also what is paused or finished. Press one to open it.">
    {efforts.length === 0 && <p className="nothing-yet">Nothing is being worked on, and nothing is planned.</p>}
    {groupsOf(efforts).map((g) => <Rows key={g.state} group={g} chosen={chosen} />)}
  </nav>
);
