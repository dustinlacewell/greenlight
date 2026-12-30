/**
 * The keys of a film or a sound, in one bar beneath it: play; the fader of its time; the time; how loud; the whole screen.
 * They stand on the desk and never on the picture; only on the whole screen they lie over its foot, and go when nothing moves.
 */
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { length } from '../../ui/format.ts';
import { Fader, type FaderHand } from '../Fader.tsx';
import { Key } from '../Key.tsx';
import { readyTo, seeker, setLoud, toggle } from './reel.ts';
import { useFull } from './useFull.ts';
import { useReel } from './useReel.ts';

const STEP = 5;
interface Props {
  of: HTMLMediaElement | null;
  /** what is shown on the whole screen: the film and this bar in one box. A sound has none. */
  stage?: RefObject<HTMLElement | null>;
  /** as long as it is, where that is known before the film has come */
  seconds?: number;
}

export function Deck({ of, stage, seconds = 0 }: Props) {
  const time = useRef<FaderHand>(null);
  const words = useRef<HTMLTimeElement>(null);
  const said = useRef('');
  const ran = useRef(false);
  const whole = (m: HTMLMediaElement) => (Number.isFinite(m.duration) && m.duration > 0 ? m.duration : seconds);
  const say = (at: number, most: number) => {
    const next = `${length(at)} / ${length(most)}`;
    if (next !== said.current && words.current) words.current.textContent = said.current = next;
  };
  const reel = useReel(of, (m) => { time.current?.move(m.currentTime, whole(m) || 1, readyTo(m)); say(m.currentTime, whole(m)); });
  const { full, turn } = useFull(stage);
  // While it runs, the small keys on the picture are out of its way (film.css).
  useEffect(() => { stage?.current?.toggleAttribute('data-runs', reel.playing); }, [stage, reel.playing]);
  const seek = useMemo(() => (of ? seeker(of) : undefined), [of]);
  const to = (second: number) => { seek?.(second); if (of) say(second, whole(of)); };
  // The hand is on the film or on its keys: the keyboard serves it. A key or a fader keeps what is its own.
  useEffect(() => {
    const el = stage?.current;
    if (!el || !of) return;
    const by: Record<string, () => void> = {
      ' ': () => toggle(of), k: () => toggle(of), m: () => setLoud(of, of.volume, !of.muted), f: turn,
      ArrowLeft: () => to(Math.max(0, of.currentTime - STEP)), ArrowRight: () => to(Math.min(whole(of), of.currentTime + STEP)),
    };
    const press = (e: KeyboardEvent) => {
      const own = (e.target as HTMLElement).closest('button, [role=slider], input');
      if (e.ctrlKey || e.metaKey || e.altKey || !by[e.key] || (own && (e.key === ' ' || own.getAttribute('role') === 'slider'))) return;
      e.preventDefault(); e.stopPropagation(); by[e.key]();
    };
    el.addEventListener('keydown', press);
    return () => el.removeEventListener('keydown', press);
  }, [of, stage, turn]);
  return (
    <div className={`film-deck${stage ? '' : ' of-sound'}`} role="group" aria-label={stage ? 'The keys of the film' : 'The keys of the sound'}>
      <Key className="film-play" sign={reel.playing ? 'pause' : 'play'} signSize={14} busy={reel.waits} aria-label={reel.playing ? 'Pause' : 'Play'} title={reel.playing ? 'Pause (Space)' : 'Play (Space)'} disabled={!of} onClick={() => of && toggle(of)} />
      <Fader ref={time} label="Time" step={STEP} disabled={!of} words={(v) => length(v)} onMove={to}
        onHold={(held) => { if (!of) return; if (held) { ran.current = !of.paused && !of.ended; of.pause(); } else if (ran.current) void of.play().catch(() => {}); }} />
      <time ref={words}>{`${length(0)} / ${length(seconds)}`}</time>
      <span className="film-loud">
        <Key sign={reel.quiet ? 'soundOff' : 'sound'} signSize={15} on={reel.quiet} dark aria-label="Quiet" title={reel.quiet ? 'With sound (M)' : 'Quiet (M)'} disabled={!of} onClick={() => of && setLoud(of, of.volume, !of.muted)} />
        <Fader label="Loudness" step={.1} value={reel.loud} words={(v) => `${Math.round(v * 100)} %`} disabled={!of} onMove={(v) => of && setLoud(of, v)} />
      </span>
      {stage && <Key sign="full" signSize={14} on={full} dark aria-label="Whole screen" title="Whole screen (F)" disabled={!of} onClick={turn} />}
    </div>
  );
}
