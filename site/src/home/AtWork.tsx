/** Who is at work: one row for each piece, what needs their word first; what is next, paused or finished is one line until it is pressed. */
import { useState, type ReactNode } from 'react';
import type { EffortRow } from '../../shared/effort.ts';
import { Icon } from '../deck/icons.tsx';
import { effortAt } from '../now/address.ts';
import { AliveDot } from '../ui/AliveDot.tsx';
import { hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { atWork, foldName, workingOn } from './at-work.ts';

const Row = ({ row }: { row: EffortRow }) => {
  const { who, does, when } = workingOn(row);
  return (
    <li>
      <Link to={effortAt(row.id)} className="hm-job">
        {row.face ? <Thumb path={row.face.path} v={row.face.mtime} width={160} /> : <i className="no-face"><Icon name="queue" size={18} /></i>}
        <b>{row.name}</b>
        <time>{when}</time>
        <span>{who && <em>{who}: </em>}{hours(does)}</span>
      </Link>
    </li>
  );
};
const Rows = ({ rows }: { rows: EffortRow[] }) => <ul>{rows.map((r) => <Row key={r.id} row={r} />)}</ul>;

function Fold({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="hm-fold">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{name}<Icon name="onward" size={14} /></button>
      {open && children}
    </div>
  );
}

/** `few`: more of the running ones than these are folded too. `tight`: all that is folded is one line, where it stands over the feed. */
export function AtWork({ efforts, few, tight }: { efforts: EffortRow[]; few: number; tight?: boolean }) {
  const { you, working, folded } = atWork(efforts);
  // One more is no line of its own.
  const cut = working.length > few + 1 ? few : working.length;
  const last = efforts.reduce<EffortRow | undefined>((a, b) => ((b.at ?? 0) > (a?.at ?? 0) ? b : a), undefined);
  const more = `${working.length - cut} more at work`;
  const rest = folded.map((g) => <Fold key={g.state} name={foldName(g)}><Rows rows={g.rows} /></Fold>);
  const names = [...(cut < working.length ? [more] : []), ...folded.map(foldName)];
  return (
    <section className="hm-work" data-help="Who works on what now. Press a row to open it.">
      {you.length > 0 && <><h2>Needs your word</h2><Rows rows={you} /></>}
      <h2>{working.length > 0 && <AliveDot />}At work now</h2>
      {working.length > 0 ? <Rows rows={working.slice(0, cut)} />
        : <p className="hm-quiet">Nobody is at work right now.{last?.at ? ` ${last.name} was the last, ${workingOn({ ...last, state: 'done' }).when}.` : ''}</p>}
      {tight ? names.length > 0 && <Fold name={names.join(', ')}>{cut < working.length && <Rows rows={working.slice(cut)} />}{rest}</Fold>
        : <>{cut < working.length && <Fold name={more}><Rows rows={working.slice(cut)} /></Fold>}{rest}</>}
    </section>
  );
}
