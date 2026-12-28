/** The second a film stands at, told at every picture to `onSecond`, and whether it runs. Without a player it stands where it was sent. */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Playback } from '../../shot/playback.ts';

/** A film needs a while to get where it was sent, and may say its old second until then:
 * until it runs from there it is told again. */
const PATIENCE_MS = 6000;
const AGAIN_MS = 1500;
const THERE = 0.6;

export function useSecond(playback: Playback | undefined, onSecond: (second: number, runs: boolean) => void) {
  const [runs, setRuns] = useState(false);
  const sent = useRef<{ second: number; until: number; again: number; stuck?: number }>({ second: 0, until: 0, again: 0 });
  const told = useRef(onSecond);
  told.current = onSecond;
  useEffect(() => {
    let frame = 0;
    const look = () => {
      const now = !!playback && !playback.paused() && !playback.ended();
      setRuns(now);
      const { second, until } = sent.current;
      const time = playback?.time() ?? second;
      const there = !!playback && Math.abs(time - second) < THERE;
      const clock = performance.now();
      if (there && now) sent.current.until = 0;
      else if (playback && !there && clock < until && clock > sent.current.again) {
        sent.current.again = clock + AGAIN_MS;
        playback.seek(second);
      }
      // A player that never ran goes on saying its old second: believe it again when that moves.
      if (clock <= until) sent.current.stuck = time;
      else if (now || time !== sent.current.stuck) sent.current.stuck = undefined;
      told.current(there || sent.current.stuck === undefined ? time : second, now);
      frame = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(frame);
  }, [playback]);
  const seek = useCallback((second: number) => {
    const clock = performance.now();
    sent.current = { second, until: clock + PATIENCE_MS, again: clock + AGAIN_MS };
    playback?.seek(second);
  }, [playback]);
  const toggle = useCallback(() => {
    if (!playback) return;
    if (playback.ended()) playback.seek(0);
    if (playback.paused() || playback.ended()) playback.play(); else playback.pause();
  }, [playback]);
  return { runs, seek, toggle };
}
