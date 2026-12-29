/** A film with what a stranger thought of it as subtitles, and the strip of both under it. */
import { useCallback, useMemo, useRef, useState } from 'react';
import type { StrangerFilm } from '../../../server/read/stranger.ts';
import type { FilmInfo } from '../../../shared/types.ts';
import { Icon } from '../../deck/icons.tsx';
import type { Playback } from '../../shot/playback.ts';
import { Player } from '../../shot/Player.tsx';
import { production } from '../../production.ts';
import { factsOf } from '../../things/file-facts.ts';
import { useHere } from '../../things/here.tsx';
import { fills } from '../play/timing.ts';
import { useBoxSize } from '../play/useBoxSize.ts';
import { usePlayKeys } from '../play/usePlayKeys.ts';
import { useStudio } from '../studio/useStudio.ts';
import { capital, cellAt, cellsOf } from './strip.ts';
import { Strip } from './Strip.tsx';
import { useFull } from './useFull.ts';
import { useSecond } from './useSecond.ts';

/** After a finger moved the strip, it stays where it was put for so long. */
const LEFT_ALONE_MS = 3000;
/** One picture in: at nought a film that may not start by itself would go on showing its still from later on. */
const FIRST = 0.03;

export function Watching({ film, back }: { film: StrangerFilm; back: () => void }) {
  const here = useHere();
  const [calm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [media] = useState(() => ({ ...factsOf(film.path, here.film, here.index).media, mtime: film.mtime }));
  const [playback, setPlayback] = useState<Playback>();
  const info = useStudio<FilmInfo>(`/api/film?p=${encodeURIComponent(film.path)}`);
  const seconds = info.data?.seconds || (info.failed ? (film.seen.at(-1)?.at ?? 0) + 5 : 0);
  const seen = useMemo(() => cellsOf(film.seen, seconds), [film, seconds]);
  const meant = useMemo(() => cellsOf(film.meant, seconds), [film, seconds]);
  const [now, setNow] = useState({ seen: -1, meant: -1 });
  const [stage, size] = useBoxSize<HTMLDivElement>();
  const full = useFull();
  const line = useRef<HTMLDivElement>(null);
  const touched = useRef(-Infinity);

  /** A strip wider than its room goes along with the film. */
  const follow = useCallback((share: number) => {
    const scroll = line.current?.parentElement;
    if (scroll && scroll.scrollWidth > scroll.clientWidth + 1) scroll.scrollLeft = share * scroll.scrollWidth - scroll.clientWidth / 2;
  }, []);
  const { runs, seek, toggle } = useSecond(playback, (second, running) => {
    if (!seconds) return;
    const share = Math.min(1, second / seconds);
    line.current?.style.setProperty('--at', share.toFixed(5));
    if (running && performance.now() - touched.current > LEFT_ALONE_MS) follow(share);
    const next = { seen: cellAt(seen, second), meant: cellAt(meant, second) };
    setNow((was) => (was.seen === next.seen && was.meant === next.meant ? was : next));
  });
  const step = useCallback((by: number) => {
    const to = seen[Math.max(0, Math.min(seen.length - 1, now.seen + by))];
    if (!to) return;
    seek(to.at);
    follow(to.at / seconds);
  }, [seen, now.seen, seek, follow, seconds]);
  usePlayKeys({ toggle, step, back });

  const take = useCallback((p?: Playback) => {
    if (p && !production.away) p.seek(FIRST);
    setPlayback(p);
  }, []);
  const ratio = info.data?.width ? info.data.width / info.data.height : 0;
  const thought = seen[now.seen];
  return (
    <>
      <div className={`st-show${production.away ? ' away' : ''}`} ref={full}>
        <div className={`st-stage${ratio && size.h && !fills(ratio, size.w / size.h) ? ' whole' : ''}`} ref={stage}>
          <Player media={media} notes={[]} start={calm || production.away ? undefined : 0} onPlayback={take} />
          {!production.away && <button className="st-press" tabIndex={-1} aria-hidden="true" onClick={(e) => { e.currentTarget.blur(); toggle(); }} />}
        </div>
        <div className="pm-words">
          {thought && <p key={thought.at}><q>{capital(thought.words)}</q><span>A stranger, second {Math.floor(thought.at)}</span></p>}
        </div>
      </div>
      <div className={`st-low${meant.length ? '' : ' alone'}`}>
        {playback && (
          <button className="st-go" aria-label={runs ? 'Stop' : 'Play'} onClick={(e) => { if (e.detail) e.currentTarget.blur(); toggle(); }}>
            <Icon name={runs ? 'pause' : 'play'} size={22} />
          </button>
        )}
        {seconds > 0 && <Strip film={film} seconds={seconds} seen={seen} meant={meant} now={now.seen} meantNow={now.meant} line={line} onGo={seek} onTouch={() => { touched.current = performance.now(); }} />}
      </div>
    </>
  );
}
