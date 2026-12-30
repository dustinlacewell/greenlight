/** Follows a film or sound: how it stands, and by `onBeat` where it is, at every frame while it runs, without drawing the page anew. */
import { useEffect, useRef, useState } from 'react';
import { asLoudAsLast, reelOf, type Reel } from './reel.ts';

const TOLD = ['play', 'pause', 'ended', 'volumechange', 'waiting', 'playing', 'canplay'] as const;
const PLACED = ['timeupdate', 'seeking', 'seeked', 'durationchange', 'progress', 'loadedmetadata'] as const;
const NONE: Reel = { playing: false, quiet: false, loud: 1, waits: false };

export function useReel(m: HTMLMediaElement | null | undefined, onBeat: (m: HTMLMediaElement) => void): Reel {
  const [reel, setReel] = useState<Reel>(() => (m ? reelOf(m) : NONE));
  const beat = useRef(onBeat);
  beat.current = onBeat;
  useEffect(() => {
    if (!m) return setReel(NONE);
    let frame = 0;
    const place = () => beat.current(m);
    const run = () => { place(); frame = m.paused || m.ended ? 0 : requestAnimationFrame(run); };
    const told = () => { setReel(reelOf(m)); frame ||= requestAnimationFrame(run); };
    asLoudAsLast(m);
    TOLD.forEach((e) => m.addEventListener(e, told));
    PLACED.forEach((e) => m.addEventListener(e, place));
    told();
    return () => { cancelAnimationFrame(frame); TOLD.forEach((e) => m.removeEventListener(e, told)); PLACED.forEach((e) => m.removeEventListener(e, place)); };
  }, [m]);
  return reel;
}
