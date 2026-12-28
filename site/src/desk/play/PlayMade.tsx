/** A shot from its first draft to its last in forty seconds, with their own words where they said them. The picture above, the drafts below. */
import { useCallback, useState } from 'react';
import type { Play } from '../../../server/read/play.ts';
import type { Shot, State } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import { go } from '../../route.ts';
import { hour, hours, length } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import { useStudio } from '../studio/useStudio.ts';
import { Frame } from './Frame.tsx';
import { playUrl, PlayTab } from './PlayTab.tsx';
import { StrangerTab } from '../stranger/StrangerTab.tsx';
import { Strip } from './Strip.tsx';
import { useBoxSize } from './useBoxSize.ts';
import { usePlay } from './usePlay.ts';
import { usePlayKeys } from './usePlayKeys.ts';
import '../../styles/play-made.css';

/** Drafts that are made ready before they are due; of films only the next one. */
const AHEAD = 4;

function Playing({ play }: { play: Play }) {
  const [calm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const p = usePlay(play.drafts, !calm);
  const [stage, size] = useBoxSize<HTMLDivElement>();
  const back = useCallback(() => go(`/shot/${encodeURIComponent(play.shot)}`), [play.shot]);
  const { show, at, beats } = p;
  usePlayKeys({ toggle: p.toggle, step: useCallback((by: number) => show(at + by), [show, at]), back });
  if (!p.beat) return <p className="pm-none">None of its drafts can be shown now.</p>;
  const run = !calm;
  const nextFilm = beats.findIndex((b, i) => i > at && b.draft.film);
  const near = beats.filter((b, i) => b.draft.path === p.shown || i >= at && i <= at + AHEAD && (i === at || !run || !b.draft.film || i === nextFilm));
  return (
    <>
      <div className="pm-stage" ref={stage} onClick={p.toggle}>
        {size.h > 0 && near.map((b) => (
          <Frame key={b.draft.path} draft={b.draft} on={b.draft.path === p.shown} due={b === p.beat} runs={p.playing || p.ended} still={!run} place={size.w / size.h} onReady={p.onReady} onLost={p.onLost} />
        ))}
      </div>
      <h1 className="pm-name">{play.name}<time>{hour(p.beat.draft.mtime)}</time></h1>
      <div className="pm-words">
        {p.cue && <p key={p.cue.from}><q>{p.cue.words}</q><span>You, {p.cue.hour ? hours(p.cue.hour) : `after ${hour(p.beat.draft.mtime)}`}</span></p>}
        {p.ended && <button onClick={p.again}>Again</button>}
      </div>
      <div className="pm-low">
        <div className="pm-go">
          <button aria-label={p.ended ? 'Again' : p.playing ? 'Stop' : 'Play'} onClick={(e) => { e.currentTarget.blur(); p.toggle(); }}>
            <Icon name={p.playing ? 'pause' : 'play'} size={28} />
          </button>
          <time>{length(p.ended ? p.total : Math.floor(p.second))} / {length(p.total)}</time>
        </div>
        <Strip beats={beats} at={at} onShow={show} />
      </div>
    </>
  );
}

export function PlayMade({ shot, film }: { shot: Shot; film: State }) {
  const { data, failed } = useStudio<Play>(playUrl(shot.id), film.title);
  const { data: made } = useStudio<{ has: boolean }>(`/api/studio/made/${encodeURIComponent(shot.id)}?has`);
  // Held as it was at the start: a draft that comes meanwhile must not move what is running.
  const [held, setHeld] = useState<Play>();
  if (data && !held) setHeld(data);
  return (
    <section className="play-made" data-help="The drafts of this shot from the first to the last, with your words where you said them. Click one to see it.">
      {held ? <Playing play={held} /> : <p className="pm-none">{failed ? 'There are too few drafts to play.' : 'Laying out the drafts…'}</p>}
      <nav className="pm-tabs shot-tabs">
        <Link to={`/shot/${encodeURIComponent(shot.id)}`}><Icon name="film" size={14} />Film</Link>
        {made?.has && <Link to={`/shot/${encodeURIComponent(shot.id)}?made`}><Icon name="made" size={14} />Made how</Link>}
        <PlayTab id={shot.id} on />
        <StrangerTab id={shot.id} />
      </nav>
      <button className="pm-back" aria-label="Back" onClick={() => go(`/shot/${encodeURIComponent(shot.id)}`)}>‹</button>
    </section>
  );
}
