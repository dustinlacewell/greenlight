/** What the keys under a film or a sound do with it, and how loud all of them play. A film is only told; it is never set anew. */
import { keep, kept } from '../../deck/kept.ts';

export interface Reel { playing: boolean; quiet: boolean; loud: number; waits: boolean }
export const reelOf = (m: Pick<HTMLMediaElement, 'paused' | 'ended' | 'muted' | 'volume' | 'readyState'>): Reel =>
  ({ playing: !m.paused && !m.ended, quiet: m.muted || !m.volume, loud: m.muted ? 0 : m.volume, waits: !m.paused && m.readyState < 3 });

/** How far it has come, in one piece from where it stands. */
export function readyTo({ buffered, currentTime }: Pick<HTMLMediaElement, 'buffered' | 'currentTime'>): number {
  for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= currentTime + .1 && buffered.end(i) >= currentTime) return buffered.end(i);
  return currentTime;
}

const LOUD = 'console.loud';
interface Loud { loud: number; quiet: boolean }
/** As loud as they had it last. */
export function asLoudAsLast(m: HTMLMediaElement): void {
  const { loud, quiet } = kept<Loud>(LOUD, { loud: 1, quiet: false });
  if (m.volume !== loud) m.volume = loud;
  if (m.muted !== quiet) m.muted = quiet;
}
export function setLoud(m: HTMLMediaElement, loud: number, quiet = !loud): void {
  // Set to nothing it is quiet, and comes back as loud as it was.
  const at = loud || m.volume || 1;
  m.volume = at;
  m.muted = quiet;
  keep(LOUD, { loud: at, quiet });
}

export const toggle = (m: HTMLMediaElement): void => { if (m.paused || m.ended) void m.play().catch(() => {}); else m.pause(); };

/** Under a hand that drags, only the last place is gone to: a film takes longer to find a place than the hand to pass it. */
export function seeker(m: HTMLMediaElement): (second: number) => void {
  let next: number | undefined;
  const go = () => { if (next === undefined) return; const to = next; next = undefined; m.currentTime = to; };
  m.addEventListener('seeked', go);
  return (second) => { next = second; if (!m.seeking) go(); };
}
