/** The talk: theirs on the right, the director's on the left, days between, the newest at the foot. */
import { memo, useEffect, useMemo, useRef } from 'react';
import type { Point, Said, Standing } from '../../shared/director.ts';
import { Mosaic } from '../mosaic/Mosaic.tsx';
import { useRow } from '../things/along.ts';
import { useHere } from '../things/here.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { base, day, hour, length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { Spinner } from '../ui/Spinner.tsx';
import type { Outgoing } from './outbox.ts';
import { shownIn } from './parts.ts';
import { answersWords, busy, nowWords, rowsOf, type Answered, type Row } from './rows.ts';
import { useFoot } from './useFoot.ts';

/** so many questions in a row stand open */
const FEW = 2;

/** What they point at. It opens there, at that second. */
export function PointWords({ on }: { on: Point }) {
  const { index } = useHere();
  const name = on.thing ? index.nameOf(on.thing) : base(on.file ?? '');
  return <>{name}{on.thing && on.file ? <small>{base(on.file)}</small> : null}{on.second !== undefined && <time>{length(on.second)}</time>}</>;
}
function PointLink({ on }: { on: Point }) {
  const { index } = useHere();
  return on.file
    ? <OpenLink className="point" thing={fileThing(on.file, { at: on.second })}><PointWords on={on} /></OpenLink>
    : <Link className="point" to={index.href(on.thing!)}><PointWords on={on} /></Link>;
}

function Words({ row }: { row: Extract<Row, { is: 'words' }> }) {
  const { one, ts, goesOn, ends, parts } = row;
  const mine = one.who === 'patron';
  return (
    <article id={one.id} className={`msg${mine ? ' mine' : ''}${goesOn ? ' goes-on' : ''}`}>
      {one.on && <PointLink on={one.on} />}
      {!!one.pictures?.length && <Mosaic of={one.pictures.map((file) => ({ file }))} most={300} name="A picture you sent" />}
      {parts.map((p, i) => (p.is === 'shown' ? <Mosaic key={i} of={p.of} /> : p.text && <div key={i} className="bubble">{mine ? <p className="typed">{p.text}</p> : <Markdown own text={p.text} />}</div>))}
      {ends && <time className="msg-time">{hour(ts)}</time>}
    </article>
  );
}
function Question({ one, answer }: Answered) {
  return <p id={one.id} className="talk-note">{one.words}. <b>{answer ? `You said: ${answer.words}` : 'Not answered'}</b></p>;
}
/** Many in a row are one line: a day of work has many, and the talk is what was said. */
function Questions({ list }: { list: Answered[] }) {
  if (list.length <= FEW) return <>{list.map((q) => <Question key={q.one.id} {...q} />)}</>;
  return <details className="talk-questions"><summary>{answersWords(list)}</summary>{list.map((q) => <Question key={q.one.id} {...q} />)}</details>;
}
/** What the director does now changes all the time: the messages are not drawn again for that. */
const One = memo(function One({ row }: { row: Row }) {
  if (row.is === 'day') return <h2 className="talk-day">{day(row.ts)}</h2>;
  if (row.is === 'words') return <Words row={row} />;
  if (row.is === 'note') return <p id={row.key} className="talk-note">{row.one.words}</p>;
  return <Questions list={row.list} />;
});

function Sending({ one, onAgain, onDrop }: { one: Outgoing; onAgain: () => void; onDrop: () => void }) {
  return (
    <article className="msg mine sending">
      {one.on && <span className="point"><PointWords on={one.on} /></span>}
      <div className="bubble">
        {one.words && <p className="typed">{one.words}</p>}
        {!!one.pictures?.length && <p className="typed">{one.pictures.length === 1 ? '1 picture' : `${one.pictures.length} pictures`}</p>}
      </div>
      {one.wrong
        ? <div className="not-sent" role="alert"><span>Not sent. {one.wrong}</span><button type="button" onClick={onAgain}>Send again</button><button type="button" onClick={onDrop}>Throw away</button></div>
        : <time className="msg-time">On its way</time>}
    </article>
  );
}

/** Where its next words will come. It changes all the time, so nobody is read each change aloud. */
const Busy = ({ standing }: { standing: Standing }) => <p className="talk-busy" aria-live="off"><Spinner /><span>{nowWords(standing)}</span></p>;

interface Props { /** the message one was sent to, and what is done when it is reached: only once, the next time the talk begins at its foot */ named: string; onNamed: () => void; said: Said[]; earlier: boolean; standing?: Standing; /** the site does not answer: nobody knows what it does now */ lost: boolean; sending: Outgoing[]; onOlder: () => Promise<void>; onAgain: (one: Outgoing) => void; onDrop: (one: Outgoing) => void }

export function TalkList({ named, onNamed, said, earlier, standing, lost, sending, onOlder, onAgain, onDrop }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const { away, toFoot, holding, bringTo } = useFoot(box, inner);
  const open = standing?.asked.map((a) => a.id).join(' ') ?? '';
  const rows = useMemo(() => rowsOf(said, new Set(open.split(' '))), [said, open]);
  const there = said.some((s) => s.id === named);
  useEffect(() => {
    const it = there && document.getElementById(named);
    if (!it) return;
    it.closest('details')?.setAttribute('open', '');
    bringTo(it);
    onNamed();
  }, [named, there]);
  // What is opened large steps on to the next picture of the talk.
  useRow(useMemo(() => rows.flatMap((r) => (r.is === 'words' ? [...(r.one.pictures ?? []), ...shownIn(r.parts)] : [])), [rows]));
  return (
    <div className="talk-region" data-help="All that you and the director said to each other. It stays, also when the site is started again.">
      <div className="talk-scroll" ref={box} tabIndex={0} aria-label="The talk">
        <div className="talk-column" ref={inner} role="log">
          {earlier && <button type="button" className="talk-older" onClick={() => void holding(onOlder)}>Show earlier messages</button>}
          {standing && !rows.length && !sending.length && (
            <div className="talk-empty">
              <h1>Talk with your director</h1>
              <p>The director leads the work on this film and hands it to makers. Ask what stands, say what you want, or show a picture.</p>
            </div>
          )}
          {rows.map((row) => <One key={row.key} row={row} />)}
          {sending.map((one) => <Sending key={one.id} one={one} onAgain={() => onAgain(one)} onDrop={() => onDrop(one)} />)}
          {!lost && busy(standing) && <Busy standing={standing} />}
        </div>
      </div>
      {away && <button type="button" className="talk-newest" data-hold onClick={toFoot}>To the newest</button>}
    </div>
  );
}
