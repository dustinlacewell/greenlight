/**
 * Outside the house: one YouTube player, given the next film when one ends. Nothing lies over it. Where the browser
 * will not start a film without a tap, it says so.
 */
import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { showingNow } from '../shot/away.ts';
import { youtubeApi, type YouTubeControls } from '../shot/youtubeApi.ts';
import { frameFor } from '../shot/YouTubePlayer.tsx';
import type { FilmsProps } from './films.ts';

const [ENDED, PLAYING, BUFFERING] = [0, 1, 3];
/** how long a film may take to start before the browser is taken to have held it back */
const WAIT = 4000;

export function TubeFilms({ clips, at, onEnd, onBlocked, ref }: FilmsProps) {
  const box = useRef<HTMLDivElement>(null);
  const player = useRef<YouTubeControls>(undefined);
  const ready = useRef(false);
  const ran = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [failed, setFailed] = useState(false);
  const now = useRef(at);
  now.current = at;
  const idOf = (i: number) => {
    const how = clips[i] && showingNow(clips[i].media);
    return how?.how === 'player' ? how.id : undefined;
  };

  /** A film that has not started in a while, and is not on its way, waits for a tap. */
  const watch = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const state = player.current?.getPlayerState();
      if (ran.current || state === PLAYING) return;
      if (state === BUFFERING) return watch();
      onBlocked(true);
    }, WAIT);
  };
  const first = useRef(at);

  useEffect(() => {
    let alive = true;
    const frame = frameFor(idOf(first.current)!, 'The film so far', 0);
    box.current!.append(frame);
    const fail = () => { if (alive) setFailed(true); };
    // A player that never gets ready is said too, not waited for without end.
    const deadline = setTimeout(fail, 20_000);
    void youtubeApi().then((YT) => {
      if (!alive) return;
      player.current = new YT.Player(frame, { events: {
        onReady: () => {
          if (!alive) return;
          ready.current = true;
          clearTimeout(deadline);
          if (now.current === first.current) player.current!.playVideo();
          else if (idOf(now.current)) player.current!.loadVideoById(idOf(now.current)!);
          watch();
        },
        onStateChange: () => {
          const state = player.current?.getPlayerState();
          if (state === PLAYING) { ran.current = true; onBlocked(false); }
          // The end of the film before may be told once more: only one that has run can end.
          if (state === ENDED && ran.current) { ran.current = false; onEnd(now.current); }
        },
        onError: () => onEnd(now.current),
      } });
    }, fail);
    return () => {
      alive = false;
      clearTimeout(timer.current);
      clearTimeout(deadline);
      player.current?.destroy();
      frame.remove();
    };
  }, []);

  const shown = useRef(at);
  useEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    ran.current = false;
    onBlocked(false);
    if (!ready.current) return;
    const id = idOf(at);
    if (!id) return player.current!.pauseVideo();
    player.current!.loadVideoById(id);
    watch();
  }, [at]);

  useImperativeHandle(ref, () => ({
    seconds: () => player.current?.getCurrentTime?.() || 0,
    restart: () => { player.current?.seekTo(0, true); player.current?.playVideo(); },
    resume: () => {
      ran.current = false;
      onBlocked(false);
      player.current?.playVideo();
      watch();
    },
  }));

  return (
    <div className="tube-films">
      <div className="youtube" ref={box} />
      {failed && <p>YouTube did not load.</p>}
    </div>
  );
}
