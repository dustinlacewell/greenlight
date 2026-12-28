/** The frame or the picture, still, and the finger or the mouse that draws on it. */
import { useRef, useState } from 'react';
import { pointIn, thinned, type Line, type Point } from '../../shared/strokes.ts';
import { Strokes } from './Strokes.tsx';
import type { FrameState } from './useFrame.ts';
import type { Look } from './useLook.ts';

/** `shape`: height over width. `turned`: the page draws it on its side, a quarter turn to the right. `look`: a picture, which one can go closer to. */
interface Props { frame: FrameState; shape: number; turned: boolean; lines: readonly Line[]; look?: Look; onLine: (line: Line) => void }

export function FramePicture({ frame, shape, turned, lines, look, onLine }: Props) {
  const going = useRef<Point[]>(undefined);
  const [now, setNow] = useState<Line>([]);
  const add = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const p of all.length ? all : [e.nativeEvent]) going.current!.push(pointIn(box, p.clientX, p.clientY, turned));
    setNow([...going.current!]);
  };
  /** A second finger came: they want to move the picture. */
  const leave = () => { going.current = undefined; setNow([]); };
  const down = (e: React.PointerEvent<HTMLElement>) => {
    if (look && !e.isPrimary) return leave();
    if (!e.isPrimary || e.button !== 0 || !frame.url) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    going.current = [];
    add(e);
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || !going.current) return;
    if (look?.two()) leave(); else add(e);
  };
  // Also when the phone takes the finger away: what was drawn stays.
  const end = (e: React.PointerEvent<HTMLElement>) => {
    if (!e.isPrimary || !going.current) return;
    const line = thinned(going.current, shape);
    going.current = undefined;
    setNow([]);
    onLine(line);
  };
  return (
    <div className={`mk-picture${look && look.zoom > 1 ? ' is-near' : ''}`} ref={look?.room} style={look && { '--zoom': look.zoom } as React.CSSProperties} {...look?.touch}>
      <div className={`mk-frame is-${frame.state}`} onPointerDown={down} onPointerMove={move}
        onPointerUp={end} onPointerCancel={end}>
        {frame.url && <img src={frame.url} alt={look ? 'The picture to draw on' : 'The film stands still here'} draggable={false} />}
        {frame.state === 'waits' && <p role="status">The {look ? 'picture' : 'frame'} is coming.</p>}
        {frame.state === 'gone' && <p role="status">This {look ? 'picture could not be opened' : 'frame could not be made'}. Your words can still be sent.</p>}
        <Strokes lines={now.length ? [...lines, now] : lines} shape={shape} fine={!!look} />
      </div>
    </div>
  );
}
