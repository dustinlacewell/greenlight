/**
 * The frame of the picture, the same on the page of the film and on that of a shot. What lies on it (`on`: a name, the
 * sound, the full screen) is there while the mouse moves, and leaves when it rests.
 */
import { useRef, type PointerEvent, type ReactNode } from 'react';
import { Sign } from './signs.tsx';
import '../styles/glass.css';

const RESTS_MS = 2200;

/** The picture fills the screen, or stands on the page again. */
export const wholeScreen = (): void => { if (document.fullscreenElement) void document.exitFullscreen(); else document.querySelector('.ed-glass')?.requestFullscreen?.().catch(() => {}); };

export function Glass({ on, className = '', children }: { on: ReactNode; className?: string; children: ReactNode }) {
  const glass = useRef<HTMLDivElement>(null);
  const rest = useRef(0);
  const away = () => glass.current?.classList.remove('near');
  const moved = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    glass.current!.classList.add('near');
    clearTimeout(rest.current);
    rest.current = window.setTimeout(() => { if (!glass.current?.querySelector('.ed-over :hover')) away(); }, RESTS_MS);
  };
  return (
    <div className={`ed-glass ${className}`} ref={glass} onPointerMove={moved} onPointerLeave={away}>
      {children}
      <div className="ed-over">{on}</div>
    </div>
  );
}

export const SoundSign = ({ quiet, onPress }: { quiet: boolean; onPress: () => void }) => (
  <button className={quiet ? 'off' : ''} title="Sound (M)" aria-label="Sound" aria-pressed={!quiet} onClick={onPress}><Sign name={quiet ? 'mute' : 'sound'} /></button>
);
export const FullSign = () => (document.fullscreenEnabled
  ? <button className="ed-full" title="Full screen (F)" aria-label="Full screen" onClick={wholeScreen}><Sign name="full" /></button> : null);
