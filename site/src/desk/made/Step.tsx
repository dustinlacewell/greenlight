/** One line of work: its drafts in a row, and below them the picture, what was said against it, and the next picture. */
import type { MadePic, MadeStrand } from '../../../server/model/made-types.ts';
import { Icon } from '../../deck/icons.tsx';
import { HeartOn } from '../../heart/Heart.tsx';
import { hours } from '../../ui/format.ts';
import { draftName, type OpenSource } from './openSource.ts';
import { Pic } from './Pic.tsx';

export function Strip({ strand, onOpen }: { strand: MadeStrand; onOpen: OpenSource }) {
  return (
    <span className="made-strip">
      {strand.strip.map((f) => (
        <span key={f.pic.path}>
          <button className={f.on ? 'on' : ''} title={hours(f.hour)} aria-label={`The draft of ${hours(f.hour)}`} onClick={() => onOpen({ file: f.pic, name: draftName(strand.name, f.hour) })}>
            <Pic pic={f.pic} />
          </button>
          {f.talkAfter && (
            <button className="made-spoke" title={`Said at ${hours(f.talkAfter.hour ?? f.hour)}`} aria-label={`What was said at ${hours(f.talkAfter.hour ?? f.hour)}`}
              onClick={() => onOpen({ talk: f.talkAfter!.path, hour: f.talkAfter!.hour })}><Icon name="words" size={13} /></button>
          )}
        </span>
      ))}
    </span>
  );
}

const Stills = ({ work, hour, pics, onOpen }: { work: string; hour: string; pics: MadePic[]; onOpen: OpenSource }) => (
  <div className="made-side">
    <time>{hours(hour)}</time>
    <div className={`made-grid n${Math.min(pics.length, 4)}`}>
      {pics.map((p, i) => <HeartOn key={i} file={p.cell ? undefined : p.path}><button title="Look at it" onClick={() => onOpen({ file: p, name: draftName(work, hour) })}><Pic pic={p} wide={1280} /></button></HeartOn>)}
    </div>
  </div>
);

export function Step({ strand, onOpen }: { strand: MadeStrand; onOpen: OpenSource }) {
  const { step, strip } = strand;
  if (!step) {
    const newest = strip.at(-1);
    return (
      <div className="made-step">
        {newest ? <Stills work={strand.name} hour={newest.hour} pics={[newest.pic]} onOpen={onOpen} /> : <div className="made-gap">no picture yet</div>}
        <p className="made-unsaid">Nobody has said anything against it yet.</p>
      </div>
    );
  }
  const { before, said, after } = step;
  const read = () => onOpen({ talk: said.talk.path, hour: said.talk.hour });
  return (
    <div className="made-step">
      <Stills work={strand.name} hour={before.hour} pics={before.pics} onOpen={onOpen} />
      <button className="made-against" title="Read the talk" onClick={read}>
        <time>{hours(said.hour)} said against it</time>
        <ul>
          {said.points.slice(0, said.yours.length ? 2 : 4).map((p) => <li key={p}>{p}</li>)}
          {said.yours.slice(0, 2).map((y) => <li key={y} className="you">{y}</li>)}
        </ul>
      </button>
      {after ? <Stills work={strand.name} hour={after.hour} pics={after.pics} onOpen={onOpen} />
        : <div className="made-side"><time /><div className="made-gap">being made</div></div>}
    </div>
  );
}
