/** One shot in one day: its picture large, the talk around it beside it, under them the steps that led there. A press on a step shows it large. */
import { useRef, useState } from 'react';
import type { Beat, Story } from '../../../shared/history.ts';
import { Plate } from '../../lines/Plate.tsx';
import { FileTalk } from '../around/FileTalk.tsx';
import { useAround } from '../around/useAround.ts';
import { nameOfFile } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { hour, hours } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { Mark } from '../../ui/Mark.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import { titleOf } from '../../ui/title.ts';
import { usePhone } from '../../ui/useNarrow.ts';
import { historyAt, type At } from '../address.ts';
import { nearName, dayName } from '../words.ts';
import { answerOf, keysOf, seen, standsAt, waits, wholeOf } from './steps.ts';

const FEW = 5;
const whoOf = (b: Beat) => (b.sent ? 'Shown to you' : b.who === 'You' ? '' : b.who);

function useSays() {
  const { index } = useHere();
  /** What was said of it; of a thing only they spoke of, the name it was shown under, not the folder it lies in. */
  return (b: Beat): string | undefined => {
    if (b.words) return hours(b.words);
    const name = b.who === 'You' && b.file ? nameOfFile(b.file.path, index) : undefined;
    return name === (b.file && titleOf(b.file.path, index)) ? undefined : name;
  };
}

function Around({ file }: { file: string }) {
  const { got, lost } = useAround(file);
  return <div className="sy-talk"><FileTalk file={file} around={got} lost={lost} /></div>;
}

function Stage({ beat }: { beat: Beat }) {
  const says = useSays()(beat);
  return (
    <div className="sy-stage">
      <Plate shot={beat.file!} width={1360} />
      <div className="sy-words">
      <div className="sy-says">
        <small>{[whoOf(beat), beat.hourless ? '' : hour(beat.ts)].filter(Boolean).join(', ')}</small>
        {says && <p>{says}</p>}
      </div>
      {beat.answers.filter((a) => a.words || a.grade).map((a) => (
        <blockquote key={`${a.ts} ${a.row}`} className="sy-answer"><header><b>You</b>{a.grade && <Mark grade={a.grade} />}</header>{a.words && <p>{a.words}</p>}</blockquote>
      ))}
      </div>
    </div>
  );
}

function Step({ beat, on, onPick }: { beat: Beat; on: boolean; onPick: () => void }) {
  const [says, answer] = [useSays()(beat), answerOf(beat)];
  return (
    <li>
      <button type="button" className="sy-step" aria-pressed={on} onClick={onPick}>
        <Thumb path={beat.file!.path} v={beat.file!.mtime} width={240} />
        <span className="sy-step-says">
          <small><time>{beat.hourless ? '' : hour(beat.ts)}</time><span>{whoOf(beat)}</span>{answer?.grade && <Mark grade={answer.grade} />}</small>
          <span>{answer?.words ? `“${answer.words}”` : says}</span>
        </span>
      </button>
    </li>
  );
}

function Asked({ of, at }: { of: NonNullable<Story['asked']>; at: At }) {
  const day = nearName(of.day)?.toLowerCase() ?? dayName(of.day);
  return <Link to={historyAt({ day: of.day, row: of.row })} className="sy-asked"><small>{of.day === at.day ? 'You had said' : `You had said, ${day}`}</small><p>{of.words}</p></Link>;
}

export function StoryPart({ story, at, whole }: { story: Story; at: At; /** it stands alone, with all its steps */ whole?: boolean }) {
  const phone = usePhone();
  const top = useRef<HTMLElement>(null);
  const beats = seen(story);
  const [picked, setPicked] = useState<number>();
  const on = beats.find((b) => b.ts === picked) ?? standsAt(beats)!;
  const steps = whole ? beats : keysOf(beats, FEW);
  const mark = standsAt(beats)?.answers.length ? answerOf(standsAt(beats)!)?.grade : undefined;
  const pick = (b: Beat) => {
    setPicked(b.ts);
    if (phone || whole) top.current?.querySelector('.sy-stage')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const inside = { day: at.day, shot: wholeOf(story) };
  const talk = story.talks[story.talks.length - 1];
  return (
    <article className={`sy${whole ? ' whole' : ''}${beats.length > 1 ? '' : ' one'}`} ref={top}>
      <header className="sy-head">
        <h2><Link to={historyAt({ day: at.day, story: story.id })}>{story.name}</Link>{story.scene && <small>{story.scene}</small>}</h2>
        {mark ? <Mark grade={mark} said /> : waits(beats) && nearName(at.day!) === 'Today' ? <em className="sy-waits">Waits for your word</em> : null}
      </header>
      {story.asked && <Asked of={story.asked} at={at} />}
      <div className="sy-view">
        <Stage key={on.file!.path} beat={on} />
        <Around key={`talk ${on.file!.path}`} file={on.file!.path} />
      </div>
      {beats.length > 1 && (
        <section className="sy-steps" aria-label="How it got there">
          <h3>How it got there</h3>
          <ol>{steps.map((b) => <Step key={`${b.ts} ${b.file!.path}`} beat={b} on={b === on} onPick={() => pick(b)} />)}</ol>
          {steps.length < beats.length && <Link to={historyAt({ day: at.day, story: story.id })} className="sy-all">All {beats.length} steps</Link>}
        </section>
      )}
      <footer className="sy-foot">
        {talk && <Link to={historyAt({ ...at, row: talk.row })}>Listen in on the talk</Link>}
        {story.media > beats.length && <Link to={historyAt({ ...inside, media: true })}>All {story.media} pictures and films</Link>}
        <Link to={historyAt({ ...inside, hours: true })}>Hour by hour</Link>
      </footer>
    </article>
  );
}
