/** What lies behind a row: the talk, the order and its answer, the work and their words, or the pictures. It says where it belongs and leads there. */
import { useEffect, useRef } from 'react';
import type { Behind as Told, HistoryRow } from '../../shared/history.ts';
import { Icon } from '../deck/icons.tsx';
import { roomAt } from '../departments/address.ts';
import { Waits } from '../now/Waits.tsx';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { SayOn } from '../things/SayOn.tsx';
import { hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { historyAt, type At } from './address.ts';
import { Files } from './Files.tsx';
import { Talk } from './Talk.tsx';
import { useBehind } from './useHistory.ts';
import { hoursOf, whoOf } from './words.ts';
import { YourWords } from './YourWords.tsx';

function Belongs({ told }: { told: Told }) {
  return (
    <dl className="hy-belongs">
      {told.places.length > 0 && <div><dt>Shot</dt><dd>{told.places.map((p, i) => (p.to && !told.places.slice(0, i).some((q) => q.to === p.to) ? <Link key={p.id} to={p.to}>{p.name}</Link> : <span key={p.id}>{p.name}</span>))}</dd></div>}
      {told.depts.length > 0 && <div><dt>Departments</dt><dd>{told.depts.map((d) => <Link key={d.id} to={roomAt(d.id)}>{d.name}</Link>)}</dd></div>}
      {told.program && <div><dt>Made by the program</dt><dd><code>{told.program}</code></dd></div>}
    </dl>
  );
}

function useName(row?: HistoryRow): string {
  const { index } = useHere();
  if (!row) return '';
  return row.name ?? (row.files.length === 1 ? nameOfFile(row.files[0].path, index) : whoOf(row));
}

function Inside({ told, at }: { told: Told; at: At }) {
  const { row, messages, talks, files = [], before, after } = told;
  if (messages) {
    return (
      <>
        {before && <Link className="hy-beside" to={historyAt({ day: before.day, row: before.key })}>What was said before</Link>}
        <Talk messages={messages} order={row.what === 'order'} message={at.message} at={(message) => historyAt({ ...at, message })} />
        {after && <Link className="hy-beside" to={historyAt({ day: after.day, row: after.key })}>What was said after</Link>}
      </>
    );
  }
  if (talks) {
    return (
      <ul className="hy-talks">
        {talks.map((t) => <li key={t.key}><Link to={historyAt({ ...at, row: t.key, message: undefined })}><b>{t.title}</b>{t.came && <span>{hours(t.came)}</span>}</Link></li>)}
      </ul>
    );
  }
  return (
    <>
      <Files files={files} width={1280} name={row.name} />
      {row.what === 'said' ? <YourWords ids={row.entries ?? []} fallback={row.words} /> : row.words && <p className="hy-yours">{hours(row.words)}</p>}
    </>
  );
}

/** A word on it goes to its shot, or its scene; what they said themselves has its own answer. */
function Say({ told, called }: { told: Told; called: string }) {
  const { index } = useHere();
  if (told.row.what === 'said') return null;
  const thing = [...told.places].reverse().find((p) => index.shot(p.id) ?? index.scene(p.id))?.id ?? 'film';
  const one = told.files?.length === 1 ? told.files[0].path : undefined;
  return <SayOn thing={thing} file={one} called={one ? undefined : called} />;
}

/** A picture comes first; a talk is long, so what it belongs to stands before it. */
function Whole({ told, at, name }: { told: Told; at: At; name: string }) {
  const talk = !!told.messages || !!told.talks;
  return <>{talk && <Belongs told={told} />}<Inside told={told} at={at} />{!talk && <Belongs told={told} />}<Say told={told} called={name} /></>;
}

export function Behind({ day, at }: { day: string; at: At & { row: string } }) {
  const { got, lost, none } = useBehind(day, at.row);
  const room = useRef<HTMLDivElement>(null);
  const name = useName(got?.row);
  useEffect(() => { if (at.message === undefined) room.current?.scrollTo({ top: 0 }); }, [at.row, at.message]);
  const close = historyAt({ ...at, row: undefined, message: undefined });
  return (
    <aside className="hy-behind" aria-label="What lies behind it" data-help="What lies behind the row you pressed.">
      <header>
        <Link to={close} className="hy-close" aria-label="Close" title="Close (Esc)"><Icon name="no" size={20} /></Link>
        <h2>{none ? 'Not found' : name}</h2>
        {got && <small>{[hoursOf(got.row), got.row.name && got.row.who].filter(Boolean).join(' · ')}</small>}
      </header>
      <div className="hy-inside" ref={room} key={at.row}>
        {none ? <p className="hy-none">Nothing of that name happened on this day.</p> : got ? <Whole told={got} at={at} name={name} /> : <Waits lost={lost} />}
      </div>
    </aside>
  );
}
