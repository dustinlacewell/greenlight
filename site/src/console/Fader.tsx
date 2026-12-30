/**
 * A fader: a knob that rides in a groove, for time or loudness. It follows `value`; while a hand is on it, it follows the
 * hand. Something that runs, such as a film, moves it by `ref.move` without drawing the page anew.
 * It is never marked like text: the browser would take the next pull for one that drags the marked text away.
 */
import { useImperativeHandle, useRef, type Ref } from 'react';
import { shareOf, stepped, valueAt } from './fader.ts';

export interface FaderHand { move: (value: number, most: number, ready?: number) => void }
interface Props {
  label: string;
  value?: number;
  most?: number;
  step: number;
  /** the value in words, for who hears the page */
  words: (value: number) => string;
  onMove: (value: number) => void;
  /** the hand took it, or let go */
  onHold?: (held: boolean) => void;
  ref?: Ref<FaderHand>;
  className?: string;
  disabled?: boolean;
}
const KNOB = 12;

export function Fader({ label, value = 0, most = 1, step, words, onMove, onHold, ref, className = '', disabled }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef({ value, most, held: false });
  if (!now.current.held) Object.assign(now.current, { value, most });
  const show = () => {
    const [el, n] = [box.current, now.current];
    if (!el) return;
    el.style.setProperty('--at', shareOf(n.value, n.most).toFixed(4));
    el.setAttribute('aria-valuenow', n.value.toFixed(2));
    el.setAttribute('aria-valuemax', n.most.toFixed(2));
    el.setAttribute('aria-valuetext', words(n.value));
  };
  useImperativeHandle(ref, () => ({
    move(v, m, ready) {
      now.current.most = m;
      if (!now.current.held) now.current.value = v;
      if (ready !== undefined) box.current?.style.setProperty('--ready', shareOf(ready, m).toFixed(3));
      show();
    },
  }));
  const to = (v: number) => { now.current.value = v; show(); onMove(v); };
  const follow = (e: React.PointerEvent) => to(valueAt(e.clientX, box.current!.getBoundingClientRect(), now.current.most, KNOB));
  const hold = (held: boolean) => { if (now.current.held !== held) { now.current.held = held; box.current?.toggleAttribute('data-held', held); onHold?.(held); } };
  return (
    <div ref={box} className={`fader ${className}`} role="slider" tabIndex={disabled ? -1 : 0} aria-label={label} aria-disabled={disabled || undefined}
      aria-valuemin={0} aria-valuemax={most} aria-valuenow={value} aria-valuetext={words(value)} style={{ '--at': shareOf(value, most), userSelect: 'none' } as React.CSSProperties} onDragStart={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (disabled || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); hold(true); follow(e); }}
      onPointerMove={(e) => { if (now.current.held) follow(e); }}
      onPointerUp={() => hold(false)} onPointerCancel={() => hold(false)} onLostPointerCapture={() => hold(false)}
      onKeyDown={(e) => { const v = disabled ? undefined : stepped(e.key, now.current.value, now.current.most, step); if (v !== undefined) { e.preventDefault(); e.stopPropagation(); to(v); } }}>
      <i className="groove" /><i className="sled"><i className="knob in-light"><i className="knob-film" /></i></i>
    </div>
  );
}
