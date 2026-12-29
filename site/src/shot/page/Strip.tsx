/** The film on the screen, from its first second to its last: its frames, how loud it is, and a face where somebody said something. The mouse skims through it; pressed, it takes the film along. */
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { colour, frames, pen, sound, type Run } from '../../screen/frames.ts';
import { clock } from '../../screen/clock.ts';
import { onSheets, RANK, wantFace, wantSheet, wantWave } from '../../screen/sheets.ts';
import { letters, nameOfWho } from '../../threads/names.ts';
import type { Spoken } from './spoken.ts';
import { useStage } from './use.ts';

/** under the frames: the sound */
const LOW = 26;
const BARS = { step: 3, thick: 2, most: 22, least: 1 };

/** Painted when the film, its sheet or the width of the page changes. */
function Painted() {
  const stage = useStage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { media, length } = stage;
  useEffect(() => {
    const el = canvas.current!;
    const paint = () => {
      const { clientWidth: width, clientHeight: height } = el.parentElement!;
      if (!width) return;
      const p = pen(el, 0, width, height);
      if (!media || !length) return;
      const run: Run = { from: 0, seconds: length, scale: width / length, width, left: 0, right: width };
      p.imageSmoothingQuality = 'high';
      frames(p, media, run, height - LOW);
      p.globalAlpha = 1;
      p.fillStyle = colour(el, '--toneless');
      sound(p, media, run, { ...BARS, ground: height - 1 });
    };
    if (media) { wantFace(media, RANK.hand); wantSheet(media, RANK.hand); wantWave(media, RANK.hand); }
    paint();
    const off = onSheets(paint);
    const size = new ResizeObserver(paint);
    size.observe(el.parentElement!);
    return () => { off(); size.disconnect(); };
  }, [media, length]);
  return <canvas ref={canvas} />;
}

function Now() {
  const { over, second, length } = useStage('run');
  const at = (s: number) => ({ left: `${(100 * s) / (length || 1)}%` });
  return <>{over !== undefined && <span className="sp-skim" style={at(over)} />}<span className="ed-playhead" style={at(second)} /></>;
}
/** for how long a face stands out once the film has come to it */
const LIT = 3;

function Faces({ said, onReach }: { said: Spoken[]; onReach: (one: Spoken) => void }) {
  const { length, second, playing } = useStage('run');
  if (!length) return null;
  return said.map((one) => (
    <button key={one.id} className={`sp-face th-face${one.who === 'patron' ? ' you' : one.who === 'director' ? ' dir' : ''}${playing && second >= one.second && second < one.second + LIT ? ' now' : ''}`}
      style={{ left: `clamp(1.3%, ${(100 * one.second) / length}%, 98.7%)` }} title={one.words} aria-label={`${nameOfWho(one.who)}, at ${clock(one.second)}`} onClick={() => onReach(one)}>{letters(one.who)}</button>
  ));
}

export function Strip({ said, onReach }: { said: Spoken[]; onReach: (one: Spoken) => void }) {
  const stage = useStage();
  const held = useRef<'played' | 'stood'>(undefined);
  const [pulls, setPulls] = useState(false);
  const at = (e: PointerEvent) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - left) / width)) * stage.length;
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    held.current = stage.playing ? 'played' : 'stood';
    setPulls(true);
    stage.seek(at(e), false);
  };
  const move = (e: PointerEvent) => {
    if (held.current) stage.seek(at(e), false);
    else if (e.pointerType === 'mouse') stage.skim(at(e));
  };
  const up = () => {
    if (held.current === 'played') stage.seek(stage.second, true);
    held.current = undefined;
    setPulls(false);
  };
  return (
    <section className="sp-strip" aria-label="The clip" data-help="The clip from its start to its end. Move over it to look, press to go there. A face is something that was said of that second.">
      <div className={`sp-run${pulls ? ' pulls' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (!held.current) stage.skim(); }}>
        <Painted /><Now />
      </div>
      <Faces said={said} onReach={onReach} />
    </section>
  );
}
