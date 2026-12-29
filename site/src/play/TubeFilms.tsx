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

  const begins = (i: number) => clips[i]?.part?.from ?? 0;
  /** The film from where its clip begins; YouTube takes whole seconds only. */
  const load = (i: number) => player.current!.loadVideoById({ videoId: idOf(i)!, startSeconds: Math.floor(begins(i)) });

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
    const frame = frameFor(idOf(first.current)!, 'The film so far', Math.floor(begins(first.current)));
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
          else if (idOf(now.current)) load(now.current);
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
    if (!idOf(at)) return player.current!.pauseVideo();
    load(at);
    watch();
  }, [at]);

  // A clip that was trimmed ends before its film does.
  useEffect(() => {
    const end = clips[at]?.part?.to;
    if (end === undefined) return;
    const look = setInterval(() => {
      if (!ran.current || (player.current?.getCurrentTime?.() ?? 0) < end) return;
      ran.current = false;
      onEnd(at);
    }, 100);
    return () => clearInterval(look);
  }, [at]);

  useImperativeHandle(ref, () => ({
    seconds: () => Math.max(0, (player.current?.getCurrentTime?.() || 0) - begins(now.current)),
    restart: () => { player.current?.seekTo(begins(now.current), true); player.current?.playVideo(); },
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
