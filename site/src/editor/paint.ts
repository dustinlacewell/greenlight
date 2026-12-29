/** What is drawn on the line and not written in the page: the frames and the sound of a clip, the ruler, the small map. Only what is in sight. */
import { clock } from '../screen/clock.ts';
import { colour, frames, pen, sound } from '../screen/frames.ts';
import type { Box, Layout } from './layout.ts';
import { xOf } from './layout.ts';
import { ticks } from './ruler.ts';

const HIGH = 84;
const FRAMES = 60;
const WAVE = 19;
const BAR = 2;
export const RULER = 26;

export function paintClip(el: HTMLElement, { laid, width }: Box, x: number, from: number, to: number): void {
  const canvas = el.querySelector('canvas')!;
  const wide = Math.max(3, width - 2);
  const [left, right] = [Math.max(0, from - x), Math.min(wide, to - x)];
  if (!laid.film || right <= left) { canvas.width = 0; return; }
  const p = pen(canvas, left, Math.ceil(right - left), HIGH);
  const run = { from: laid.from, seconds: laid.seconds, scale: width / (laid.seconds || 1), width: wide, left, right };
  frames(p, laid.film, run, FRAMES);
  p.fillStyle = colour(el, '--tone');
  p.globalAlpha = .8;
  sound(p, laid.film, run, { step: BAR, thick: 1.4, most: WAVE, ground: HIGH - 2 });
}

export function paintRuler(canvas: HTMLCanvasElement, layout: Layout, scale: number, pad: number, from: number, to: number): void {
  const p = pen(canvas, from, Math.max(1, to - from), RULER);
  const [low, high, words] = ['--mark-low', '--mark-high', '--dim'].map((n) => colour(canvas, n));
  p.font = `12px ${getComputedStyle(canvas).fontFamily}`;
  p.textBaseline = 'middle';
  if (!layout.seconds) return;
  for (const { time, large } of ticks(layout.seconds, scale)) {
    const x = xOf(layout, time) + pad - from;
    if (x < -60 || x > to - from) continue;
    p.fillStyle = large ? high : low;
    p.fillRect(Math.round(x), large ? 17 : 21, 1, large ? 7 : 3);
    if (!large) continue;
    p.fillStyle = words;
    p.fillText(clock(time), x + 5, 12);
  }
}

/** The whole line, small. `toneOf`: the colour of a clip. */
export function paintMap(canvas: HTMLCanvasElement, layout: Layout, lane: number, toneOf: (b: Box) => string | undefined): void {
  const p = pen(canvas, 0, canvas.parentElement!.clientWidth, 16);
  const k = canvas.parentElement!.clientWidth / lane;
  p.globalAlpha = .5;
  for (const b of layout.clips) {
    p.fillStyle = toneOf(b) ?? colour(canvas, '--faint');
    p.fillRect(b.x * k, 3, Math.max(1, b.width * k - 1), 10);
  }
}
