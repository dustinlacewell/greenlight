/** What is drawn on the line and not written in the page: the frames and the sound of a clip, the ruler, the small map. Only what is in sight. */
import type { Media } from '../../shared/types.ts';
import type { Box, Layout } from './layout.ts';
import { xOf } from './layout.ts';
import { clock, ticks } from './ruler.ts';
import { cellOf, faceOf, sheetOf, waveOf } from './sheets.ts';
import { bars } from './wave.ts';

const HIGH = 84;
const FRAMES = 60;
const WAVE = 19;
const BAR = 2;
export const RULER = 26;
const dots = () => Math.min(2, devicePixelRatio);

/** A pen on `width` by `height`, whose own dots are as fine as the screen's. */
function pen(canvas: HTMLCanvasElement, left: number, width: number, height: number): CanvasRenderingContext2D {
  canvas.width = width * dots();
  canvas.height = height * dots();
  canvas.style.left = `${left}px`;
  canvas.style.width = `${width}px`;
  const p = canvas.getContext('2d')!;
  p.scale(dots(), dots());
  return p;
}
const colour = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name);

/** The frames of a film side by side, each of the second it stands at. The last one is cut, never squeezed. */
function frames(p: CanvasRenderingContext2D, film: Media, { from, seconds }: Box['laid'], scale: number, clip: number, left: number, right: number): void {
  const sheet = sheetOf(film);
  const face = faceOf(film);
  const whole = sheet?.picture ?? face;
  if (!whole) return;
  const [w, h] = sheet ? [sheet.grid.width, sheet.grid.height] : [face!.naturalWidth, face!.naturalHeight];
  const wide = (FRAMES * w) / h;
  // Until its frames have come the one picture there is stands for all, faint.
  p.globalAlpha = sheet ? 1 : .4;
  for (let i = Math.floor(left / wide); i * wide < right; i++) {
    const x = i * wide;
    const seen = Math.min(wide, clip - x);
    if (seen <= 0) break;
    const cell = sheet ? cellOf(sheet, from + Math.min(seconds - .01, (x + seen / 2) / scale)) : { x: 0, y: 0, w, h };
    const part = (w * seen) / wide;
    p.drawImage(whole, cell.x + (w - part) / 2, cell.y, part, h, x - left, 0, seen, FRAMES);
  }
}

export function paintClip(el: HTMLElement, { laid, width }: Box, x: number, from: number, to: number): void {
  const canvas = el.querySelector('canvas')!;
  const wide = Math.max(3, width - 2);
  const [left, right] = [Math.max(0, from - x), Math.min(wide, to - x)];
  if (!laid.film || right <= left) { canvas.width = 0; return; }
  const p = pen(canvas, left, Math.ceil(right - left), HIGH);
  const scale = width / (laid.seconds || 1);
  frames(p, laid.film, laid, scale, wide, left, right);
  const loud = waveOf(laid.film);
  if (!loud.length || !laid.seconds) return;
  p.fillStyle = colour(el, '--tone');
  p.globalAlpha = .8;
  bars(loud, laid.from + left / scale, BAR / scale, Math.ceil((right - left) / BAR)).forEach((high, i) => { if (high) p.fillRect(i * BAR, HIGH - 2 - high * WAVE, 1.4, high * WAVE); });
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
