/** What is painted of a film on a strip: its frames side by side, and how loud it is. Both pages paint with it: the line of the film and the strip of one shot. */
import type { Media } from '../../shared/types.ts';
import { cellOf, faceOf, sheetOf, waveOf } from './sheets.ts';
import { bars } from './wave.ts';

const dots = () => Math.min(2, devicePixelRatio);

/** A pen on `width` by `height`, whose own dots are as fine as the screen's. */
export function pen(canvas: HTMLCanvasElement, left: number, width: number, height: number): CanvasRenderingContext2D {
  canvas.width = width * dots();
  canvas.height = height * dots();
  canvas.style.left = `${left}px`;
  canvas.style.width = `${width}px`;
  const p = canvas.getContext('2d')!;
  p.scale(dots(), dots());
  return p;
}
export const colour = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name);

/** A length of film on the paper: the second it begins at and how many it has, how large a second is, how wide all of it is, and the part of that in sight. */
export interface Run { from: number; seconds: number; scale: number; width: number; left: number; right: number }

/** The frames of a film side by side, `high` dots each, each of the second it stands at. The last one is cut, never squeezed. */
export function frames(p: CanvasRenderingContext2D, film: Media, { from, seconds, scale, width, left, right }: Run, high: number): void {
  const sheet = sheetOf(film);
  const face = faceOf(film);
  const whole = sheet?.picture ?? face;
  if (!whole) return;
  const [w, h] = sheet ? [sheet.grid.width, sheet.grid.height] : [face!.naturalWidth, face!.naturalHeight];
  const wide = (high * w) / h;
  // Until its frames have come the one picture there is stands for all, faint.
  p.globalAlpha = sheet ? 1 : .4;
  for (let i = Math.floor(left / wide); i * wide < right; i++) {
    const x = i * wide;
    const seen = Math.min(wide, width - x);
    if (seen <= 0) break;
    const cell = sheet ? cellOf(sheet, from + Math.min(seconds - .01, (x + seen / 2) / scale)) : { x: 0, y: 0, w, h };
    const part = (w * seen) / wide;
    p.drawImage(whole, cell.x + (w - part) / 2, cell.y, part, h, x - left, 0, seen, high);
  }
}

/** How a bar of the sound lies: a bar each `step` dots, `thick` of them filled, `most` high at the loudest, on `ground`. */
export interface Bars { step: number; thick: number; most: number; ground: number; /** what silence has */ least?: number }

export function sound(p: CanvasRenderingContext2D, film: Media, { from, seconds, scale, left, right }: Run, { step, thick, most, ground, least = 0 }: Bars): void {
  const loud = waveOf(film);
  if (!loud.length || !seconds) return;
  bars(loud, from + left / scale, step / scale, Math.ceil((right - left) / step)).forEach((loudest, i) => {
    const high = Math.max(least, loudest * most);
    if (high) p.fillRect(i * step, ground - high, thick, high);
  });
}
