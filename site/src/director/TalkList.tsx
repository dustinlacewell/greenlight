/** The talk: theirs on the right, the director's on the left, days between, the newest at the foot. */
import { useRef, useState } from 'react';
import type { Point, Said, Standing } from '../../shared/director.ts';
import { thumbUrl } from '../api.ts';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { kindOfPath } from '../shot/kind.ts';
import { useHere } from '../things/here.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { base, day, hour, length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import type { Outgoing } from './outbox.ts';
import { answersWords, rowsOf, type Answered, type Row } from './rows.ts';
import { useFoot } from './useFoot.ts';

/** What they point at. It opens there, at that second. */
/** so many questions in a row stand open */
const FEW = 2;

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

/** A film or picture the director names, to look at. One that is not there is not shown. */
function NamedFile({ path }: { path: string }) {
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const kind = kindOfPath(path);
  return (
    <OpenLink className={`named is-${kind}`} thing={fileThing(path)} title={path}>
      {kind !== 'audio' && <img src={thumbUrl(path, undefined, 780)} alt="" loading="lazy" onError={() => setGone(true)} />}
      <span>{base(path)}</span>
    </OpenLink>
  );
}

function Words({ row }: { row: Extract<Row, { is: 'words' }> }) {
  const { one, ts, goesOn, files } = row;
  const mine = one.who === 'patron';
  return (
    <article id={one.id} className={`msg${mine ? ' mine' : ''}${goesOn ? ' goes-on' : ''}`}>
      {one.on && <PointLink on={one.on} />}
      {mine ? one.words && <p className="typed">{one.words}</p> : <Markdown own text={one.words} />}
      <SentPictures of={one.pictures} />
      {files.length > 0 && <div className="named-files">{files.map((p) => <NamedFile key={p} path={p} />)}</div>}
      <time className="msg-time">{hour(ts)}</time>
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
function One({ row }: { row: Row }) {
  if (row.is === 'day') return <h2 className="talk-day">{day(row.ts)}</h2>;
  if (row.is === 'words') return <Words row={row} />;
  if (row.is === 'note') return <p id={row.key} className="talk-note">{row.one.words}</p>;
  return <Questions list={row.list} />;
}

function Sending({ one, onAgain, onDrop }: { one: Outgoing; onAgain: () => void; onDrop: () => void }) {
  return (
    <article className="msg mine sending">
      {one.on && <span className="point"><PointWords on={one.on} /></span>}
      {one.words && <p className="typed">{one.words}</p>}
      {!!one.pictures?.length && <p className="typed">{one.pictures.length === 1 ? '1 picture' : `${one.pictures.length} pictures`}</p>}
      {one.wrong
        ? <div className="not-sent" role="alert"><span>Not sent. {one.wrong}</span><button type="button" onClick={onAgain}>Send again</button><button type="button" onClick={onDrop}>Throw away</button></div>
        : <time className="msg-time">On its way</time>}
    </article>
  );
}

interface Props { said: Said[]; earlier: boolean; standing?: Standing; sending: Outgoing[]; onOlder: () => Promise<void>; onAgain: (one: Outgoing) => void; onDrop: (one: Outgoing) => void }

export function TalkList({ said, earlier, standing, sending, onOlder, onAgain, onDrop }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const { away, toFoot, holding } = useFoot(box, inner);
  const rows = rowsOf(said, new Set(standing?.asked.map((a) => a.id)));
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
        </div>
      </div>
      {away && <button type="button" className="talk-newest" onClick={toFoot}>To the newest</button>}
    </div>
  );
}
