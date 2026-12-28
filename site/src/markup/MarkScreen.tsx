/**
 * One frame of a film, or a picture, to draw on and to write about. Its regions: the way back, the
 * picture, the steps to the frame beside it (a picture has none), the drawing's tools, the words with Send. It is told everything and knows
 * nothing of where it stands.
 */
import { useEffect, useRef, useState } from 'react';
import { clockOf } from '../../shared/frame.ts';
import { CLOSEST } from '../../shared/look.ts';
import { cleared, linesOf, undone, withLine, type Drawing } from '../../shared/strokes.ts';
import { settled } from '../deck/kept.ts';
import { Icon } from '../deck/icons.tsx';
import { PictureField } from '../pictures/PictureField.tsx';
import type { Pictures } from '../pictures/usePictures.ts';
import { FramePicture } from './FramePicture.tsx';
import type { FrameState } from './useFrame.ts';
import { useLook } from './useLook.ts';

/** `tall`: a phone held upright. `wide`: a phone on its side. */
export type Room = 'desk' | 'tall' | 'wide';

interface Props {
  room: Room;
  /** on an upright phone, begin with the picture turned and large */
  large?: boolean;
  frame: FrameState;
  shape: number;
  /** of a film; without them it is a picture, which can be looked at more closely */
  steps?: { second: number; onStep: (by: 1 | -1) => void };
  /** they went closer to the picture */
  onNear?: () => void;
  drawing: Drawing;
  words: string;
  pics: Pictures;
  onDrawing: (drawing: Drawing) => void;
  onWords: (words: string) => void;
  onSend: (words: string) => void;
  onBack: () => void;
}

export function MarkScreen({ room, large, frame, shape, steps, onNear, drawing, words, pics, onDrawing, onWords, onSend, onBack }: Props) {
  const [big, setBig] = useState(!!large);
  const field = useRef<HTMLTextAreaElement>(null);
  const going = useRef(false);
  const turned = !!steps && big && room === 'tall';
  const look = useLook(!steps);
  const near = look.zoom > 1;
  useEffect(() => { if (near) onNear?.(); }, [near]);
  const lines = linesOf(drawing);
  const ready = lines.length > 0 || !!words.trim() || pics.any;
  const undo = () => { if (drawing.length) onDrawing(undone(drawing)); };
  const send = async () => {
    if (!ready || pics.busy || going.current) return;
    going.current = true;
    onSend(await settled(field.current));
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); }
    if (steps && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); steps.onStep(e.key === 'ArrowLeft' ? -1 : 1); }
  };
  // The keyboard must not fall before a tap is taken: the button would move from under the thumb.
  const steady = (e: React.PointerEvent) => e.preventDefault();
  return (
    <div className={`mk is-${turned ? 'wide is-turned' : room}${steps ? '' : ' of-picture'}`} style={{ '--shape': shape } as React.CSSProperties} onKeyDown={keys}>
      <header className="mk-head">
        {turned ? <button onClick={() => setBig(false)}>Done</button> : <button onPointerDown={steady} onClick={onBack}>‹ Back<span> to the {steps ? 'film' : 'picture'}</span></button>}
        {!lines.length && <p>{steps ? 'Draw on the picture.' : room === 'desk' ? 'Draw on the picture. The wheel makes it larger.' : 'Draw on it. Two fingers make it larger.'}</p>}
      </header>
      <FramePicture frame={frame} shape={shape} turned={turned} lines={lines} look={steps ? undefined : look} onLine={(line) => onDrawing(withLine(drawing, line))} />
      {steps && <div className="mk-steps" role="group" aria-label="The frame">
        <button aria-label="One frame back" title="One frame back (left arrow)" onClick={() => steps.onStep(-1)}>‹</button>
        <time>{clockOf(steps.second)}</time>
        <button aria-label="One frame on" title="One frame on (right arrow)" onClick={() => steps.onStep(1)}>›</button>
      </div>}
      <div className="mk-tools" role="group" aria-label="The drawing">
        <button title="Take back the last line (Ctrl+Z)" aria-disabled={!drawing.length} onClick={undo}>Undo</button>
        <button title="Take all lines away. Undo brings them back." aria-disabled={!lines.length} onClick={() => onDrawing(cleared(drawing))}>Clear</button>
        {!steps && <button title="Look closer (the wheel does it too)" aria-disabled={look.zoom >= CLOSEST} onClick={() => look.by(2)}>Larger</button>}
        {!steps && <button title="The whole picture again" aria-disabled={!near} onClick={() => look.by(0)}>Whole</button>}
        {steps && room === 'tall' && !turned && <button className="mk-larger" onClick={() => setBig(true)}><Icon name="full" size={18} />Larger</button>}
      </div>
      {!turned && (
        <>
          <PictureField pics={pics} className="mk-say"><textarea ref={field} className="mk-words" data-kept rows={1} value={words} placeholder="Your words, if you like" aria-label={`Your words about this ${steps ? 'frame' : 'picture'}`}
            onChange={(e) => onWords(e.target.value)} /></PictureField>
          <button className="mk-send" aria-disabled={!ready || pics.busy} onPointerDown={steady} onClick={() => void send()}>Send</button>
        </>
      )}
    </div>
  );
}
