/**
 * The film so far, as a film: one shot after the other, filling the screen, the marks and the skips beside it. The
 * shot's name shows for two seconds in a strip of its own. It ends on a quiet page that says how much there is.
 */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { State } from '../../shared/types.ts';
import { Rail } from '../deck/Rail.tsx';
import { Heart } from '../heart/Heart.tsx';
import type { Index } from '../film-index.ts';
import { secondsOf, type Reel } from '../film/reel.ts';
import { length } from '../ui/format.ts';
import { useBox } from '../deck/box.ts';
import type { FilmsHandle, FilmsProps } from './films.ts';
import { HomeFilms } from './HomeFilms.tsx';
import { leave } from './open.ts';
import { reelHere } from './playable.ts';
import { production } from '../production.ts';
import { TubeFilms } from './TubeFilms.tsx';
import { useMarking } from './useMarking.ts';
import { FolderRound } from '../things/ToFolder.tsx';

export function PlayPage({ film, index }: { film: State; index: Index }) {
  // Held as it was at the start: a mark or a new film must not move what is running.
  const [reel] = useState(() => reelHere(film, index));
  if (reel.clips.length === 0) {
    return (
      <div className="screen full reel-play">
        <div className="reel-end"><b>No film to play yet.</b><button onClick={leave}>Back to the film</button></div>
      </div>
    );
  }
  return <Playing film={film} reel={reel} />;
}

function Playing({ film, reel }: { film: State; reel: Reel }) {
  useBox();
  const { clips } = reel;
  const [at, setAt] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const films = useRef<FilmsHandle>(null);
  const done = at >= clips.length;
  const clip = clips[Math.min(at, clips.length - 1)];
  const marking = useMarking(film, clip);
  // All of it inside the tap, so that the next one may sound.
  const jump = (to: number) => flushSync(() => setAt(to));
  const next = () => jump(at + 1);
  const back = () => ((films.current?.seconds() ?? 0) > 3 || at === 0 ? films.current?.restart() : jump(at - 1));
  const props: FilmsProps = {
    clips, at, onBlocked: setBlocked, onEnd: (i) => setAt((now) => (now === i ? i + 1 : now)),
  };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
      if (e.key === 'ArrowRight') setAt((i) => Math.min(clips.length, i + 1));
      if (e.key === 'ArrowLeft') setAt((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [clips.length]);

  return (
    <div className={`screen full reel-play${done ? ' done' : ''}`} data-hold={done ? undefined : true}>
      <div className="film-box">
        <p key={at} className="reel-name">{done ? '' : clip.shot.name}</p>
        <div className="reel-stage">
          {production.away ? <TubeFilms {...props} ref={films} /> : <HomeFilms {...props} ref={films} />}
        </div>
        {blocked && !done && (
          <div className="reel-blocked" role="status">
            <span>Your phone waits for a tap.</span>
            <button onClick={() => films.current?.resume()}>{at ? 'Play next' : 'Play'}</button>
          </div>
        )}
      </div>
      {done ? <End reel={reel} onAgain={() => jump(0)} />
        : <Rail wide={{ grade: marking.grade, onGrade: marking.mark, skip: { onBack: back, onNext: next } }} onClose={leave}><Heart file={clip.media.path} main /><FolderRound file={clip.media.path} /></Rail>}
    </div>
  );
}

function End({ reel, onAgain }: { reel: Reel; onAgain: () => void }) {
  const total = secondsOf(reel);
  return (
    <div className="reel-end">
      <p>That is all there is so far.</p>
      <b>{total === undefined ? '' : length(total)}</b>
      <div>
        <button onClick={onAgain}>Play again</button>
        <button onClick={leave}>Back to the film</button>
      </div>
      {reel.held && <p className="quiet">Some newer films play only at home.</p>}
    </div>
  );
}
