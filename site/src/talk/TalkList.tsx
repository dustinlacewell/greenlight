/** The talk: theirs on the right, the director's on the left, days between, the newest at the foot. */
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { Point, Said, Standing } from '../../shared/director.ts';
import { replyIn, type Quote } from '../../shared/reply.ts';
import { Act } from '../console/Act.tsx';
import { Mosaic } from './films/Mosaic.tsx';
import { useRow } from '../things/along.ts';
import { useHere } from '../things/here.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { base, day, hour, length } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { Spinner } from '../ui/Spinner.tsx';
import type { Step } from '../../shared/steps.ts';
import { goesOn, withSteps, type Shown } from './steps/between.ts';
import { CrewContext, useCrew } from './steps/crew.ts';
import { StepBox } from './steps/StepBox.tsx';
import { Typed } from './Typed.tsx';
import type { Outgoing } from '../director/outbox.ts';
import { shownIn } from '../director/parts.ts';
import { Quoted, ReplyButton } from './Reply.tsx';
import { answersWords, busy, live, nowWords, rowsOf, type Answered, type Row } from '../director/rows.ts';
import { useFoot } from '../director/useFoot.ts';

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
    ? <OpenLink className="dt-point" thing={fileThing(on.file, { at: on.second })}><PointWords on={on} /></OpenLink>
    : <Link className="dt-point" to={index.href(on.thing!)}><PointWords on={on} /></Link>;
}

/** What can be done with a message: quote it, and go to the one it quotes. */
interface Deeds { onReply: (quote: Quote) => void; onOpen: (id: string) => void }

function Words({ row, onReply, onOpen }: { row: Extract<Row, { is: 'words' }> } & Deeds) {
  const { one, ts, goesOn, ends, quote, parts } = row;
  const mine = one.who === 'patron';
  return (
    <article id={one.id} className={`dt-msg${mine ? ' mine' : ''}${goesOn ? ' dt-goes-on' : ''}`}>
      {one.on && <PointLink on={one.on} />}
      {!!one.pictures?.length && <Mosaic of={one.pictures.map((file) => ({ file }))} most={300} name="A picture you sent" />}
      {parts.map((p, i) => {
        if (p.is === 'shown') return <Mosaic key={i} of={p.of} />;
        const above = !i && quote;
        return (p.text || above) && (
          <div key={i} className="dt-bubble-line">
            <div className="dt-bubble">{above && <Quoted quote={above} onOpen={onOpen} />}{p.text && (mine ? <Typed text={p.text} /> : <Markdown own text={p.text} />)}</div>
            {p.text && <ReplyButton to={one.id} onReply={onReply} />}
          </div>
        );
      })}
      {ends && <time className="dt-msg-time">{hour(ts)}</time>}
    </article>
  );
}
function Question({ one, answer }: Answered) {
  return <p id={one.id} className="dt-talk-note">{one.words}. <b>{answer ? answer.words : 'Unanswered'}</b></p>;
}
/** Many in a row are one line: a day of work has many, and the talk is what was said. */
function Questions({ list }: { list: Answered[] }) {
  if (list.length <= FEW) return <>{list.map((q) => <Question key={q.one.id} {...q} />)}</>;
  return <details className="dt-talk-questions"><summary>{answersWords(list)}</summary>{list.map((q) => <Question key={q.one.id} {...q} />)}</details>;
}
/** What the director does now changes all the time: the messages are not drawn again for that. */
const One = memo(function One({ row, ...deeds }: { row: Row } & Deeds) {
  if (row.is === 'day') return <h2 className="dt-talk-day">{day(row.ts)}</h2>;
  if (row.is === 'words') return <Words row={row} {...deeds} />;
  if (row.is === 'note') return <p id={row.key} className="dt-talk-note">{row.one.words}</p>;
  return <Questions list={row.list} />;
});

function Sending({ one, onAgain, onDrop }: { one: Outgoing; onAgain: () => void; onDrop: () => void }) {
  const { quote, words } = replyIn(one);
  return (
    <article className="dt-msg mine sending">
      {one.on && <span className="dt-point"><PointWords on={one.on} /></span>}
      <div className="dt-bubble">
        {quote && <Quoted quote={quote} />}
        {words && <Typed text={words} />}
        {!!one.pictures?.length && <p className="typed">{one.pictures.length === 1 ? '1 picture' : `${one.pictures.length} pictures`}</p>}
      </div>
      {one.wrong
        ? <div className="dt-not-sent" role="alert"><span>Not sent. {one.wrong}</span><Act filled onClick={onAgain}>Retry</Act><Act filled danger onClick={onDrop}>Discard</Act></div>
        : <time className="dt-msg-time">Sending…</time>}
    </article>
  );
}

/** Where its next words will come. It changes all the time, so nobody is read each change aloud. */
const Busy = ({ standing }: { standing: Standing }) => <p className="dt-talk-busy" aria-live="off"><Spinner /><span>{live(nowWords(standing))}</span></p>;

interface Props { /** the message one was sent to, and what is done when it is reached: only once, the next time the talk begins at its foot */ named: string; onNamed: () => void; said: Said[]; steps: Step[]; earlier: boolean; standing?: Standing; /** the site does not answer: nobody knows what it does now */ lost: boolean; sending: Outgoing[]; onOlder: () => Promise<void>; onReply: (quote: Quote) => void; onAgain: (one: Outgoing) => void; onDrop: (one: Outgoing) => void; /** whether the newest is out of sight, and the way there */ onAway: (away: boolean, toFoot: () => void) => void }

export function TalkList({ named, onNamed, said, steps, earlier, standing, lost, sending, onOlder, onReply, onAgain, onDrop, onAway }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const { away, toFoot, holding, bringTo, letGo } = useFoot(box, inner);
  useEffect(() => onAway(away, toFoot), [away, toFoot, onAway]);
  const open = standing?.asked.map((a) => a.id).join(' ') ?? '';
  const rows = useMemo(() => rowsOf(said, new Set(open.split(' '))), [said, open]);
  const shown = useMemo<Shown[]>(() => withSteps(said, rows, steps, earlier), [said, rows, steps, earlier]);
  const crew = useCrew(steps);
  const live = sending.length ? undefined : goesOn(shown, !lost && busy(standing));
  // A message to go to: named in the address, or quoted in a reply. An old one is fetched first.
  const [wanted, setWanted] = useState(named);
  useEffect(() => { if (named) setWanted(named); }, [named]);
  useEffect(() => {
    if (!wanted || !said.length) return;
    const it = document.getElementById(wanted);
    if (!it && earlier) return void holding(onOlder);
    setWanted('');
    if (named) onNamed();
    if (!it) return;
    it.closest('details')?.setAttribute('open', '');
    bringTo(it);
  }, [wanted, said, earlier]);
  // What is opened large steps on to the next picture of the talk.
  useRow(useMemo(() => rows.flatMap((r) => (r.is === 'words' ? [...(r.one.pictures ?? []), ...shownIn(r.parts)] : [])), [rows]));
  return (
    <div className="dt-talk-region" data-help="All that you and the director said to each other. It stays, also when the site is started again.">
      <div className="dt-talk-scroll" ref={box} tabIndex={0} aria-label="The talk">
        <div className="dt-talk-column" ref={inner} role="log">
          {earlier && <Act filled className="dt-talk-older" onClick={() => void holding(onOlder)}>Load earlier messages</Act>}
          {standing && !shown.length && !sending.length && (
            <div className="dt-talk-empty">
              <h1>Talk with your director</h1>
              <p>The director leads the work on this film and hands it to the departments. Ask what stands, say what you want, or show a picture.</p>
            </div>
          )}
          {shown.map((row) => (row.is === 'steps'
            ? <CrewContext key={row.key} value={crew}><StepBox steps={row.steps} now={row === live ? nowWords(standing!) : undefined} onOpen={letGo} /></CrewContext>
            : <One key={row.key} row={row} onReply={onReply} onOpen={setWanted} />))}
          {sending.map((one) => <Sending key={one.id} one={one} onAgain={() => onAgain(one)} onDrop={() => onDrop(one)} />)}
          {!live && !lost && busy(standing) && <Busy standing={standing} />}
          <div className="dt-strip-room" />
        </div>
      </div>
    </div>
  );
}
