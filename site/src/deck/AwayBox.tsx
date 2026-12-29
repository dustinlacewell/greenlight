/**
 * A film on the screen of the phone, outside the house: YouTube's player, and nothing lies over it, or the way to YouTube.
 *
 * The player is put on the page before the tap, unseen behind the pictures (`warm`), so that the tap on a moment is
 * the tap that plays. A tap that comes before it is ready makes a player that starts by itself.
 */
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { Playback } from '../shot/playback.ts';
import type { Showing } from '../shot/showing.ts';
import { YouTubePlayer } from '../shot/YouTubePlayer.tsx';

/** `play`: from this second, or on from where it stands. `stop`: it stands still, and says at which second. */
export interface AwayHandle { play: (second?: number) => void; stop: () => number | undefined }

interface Props {
  how: Exclude<Showing, { how: 'file' }>; title: string; second?: number;
  /** its pictures have come, so the player may be made ready */
  warm?: boolean;
  /** it is seen now; put away again, it is silent */
  up: boolean;
  ref?: Ref<AwayHandle>;
}

export function AwayBox({ how, title, second, warm, up, ref }: Props) {
  const player = useRef<Playback>(undefined);
  const [failed, setFailed] = useState(false);
  const [mounted, setMounted] = useState(false);
  /** The second a player is made to start at; without it the player waits. A film that runs as soon as its page stands is made to start so. */
  const [from, setFrom] = useState(second);
  useEffect(() => {
    if (!warm) return;
    const t = setTimeout(() => setMounted(true), 600);
    return () => clearTimeout(t);
  }, [warm]);
  useEffect(() => { if (!up) player.current?.pause(); }, [up]);
  useImperativeHandle(ref, () => ({
    play: (s?: number) => {
      const ready = player.current;
      if (!ready) return setFrom((f) => s ?? f ?? 0);
      if (s !== undefined) ready.seek(s);
      ready.play();
    },
    stop: () => { player.current?.pause(); return player.current?.time(); },
  }), []);
  if (how.how === 'player' && !failed) {
    if (!mounted && !up && from === undefined) return null;
    return <YouTubePlayer key={`${how.id}:${from}`} id={how.id} title={title} start={from} onPlayback={(p) => { player.current = p; }} onFail={() => setFailed(true)} />;
  }
  if (!up) return null;
  return (
    <p className="elsewhere">
      {how.how === 'absent' ? 'Not on YouTube yet. It plays on the computer at home.'
        : <a className="button" href={`${how.url}?t=${Math.floor(second ?? 0)}`} target="_blank" rel="noopener noreferrer">Watch on YouTube</a>}
    </p>
  );
}
