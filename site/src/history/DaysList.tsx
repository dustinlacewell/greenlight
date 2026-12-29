/** The days, the newest on top: the date, how much happened, what they loved, three small pictures. */
import type { DayLine } from '../../shared/history.ts';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { Link } from '../ui/Link.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { historyAt } from './address.ts';
import { dayName, muchIn, nearName } from './words.ts';

const dayPage = (day: string) => historyAt({ day });

function Day({ line, on, to }: { line: DayLine; on: boolean; to: (day: string) => string }) {
  const { index } = useHere();
  const near = nearName(line.day);
  return (
    <li>
      <Link to={to(line.day)} className={`hy-day${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}>
        <b>{near ?? dayName(line.day)}</b>
        {near && <span>{dayName(line.day)}</span>}
        <small>{muchIn(line)}</small>
        {line.faces.length > 0 && <div className="hy-faces">{line.faces.map((f) => <Thumb key={f.path} path={f.path} v={f.mtime} width={160} />)}</div>}
        {line.loved.length > 0 && <small className="hy-loved">You loved: {line.loved.map((w) => w.name ?? nameOfFile(w.path, index)).join(', ')}</small>}
      </Link>
    </li>
  );
}

/** `to`: where a press leads, where that is not the page of the day. */
export const DaysList = ({ days, on, to = dayPage }: { days: DayLine[]; on?: string; to?: (day: string) => string }) => (
  <ol className="hy-days">{days.map((d) => <Day key={d.day} line={d} on={d.day === on} to={to} />)}</ol>
);
